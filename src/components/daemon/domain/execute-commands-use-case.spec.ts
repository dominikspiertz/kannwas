import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import type { Ticket } from '../../../db'
import { CommandVerb, TicketStatus } from '../../../db'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { adoptDefinition } from '../../definition'
import { createTestDefinition } from '../../definition/data-access/definition.fixtures'
import { createTestConfig } from '../../definition/domain/config.fixtures'
import { configSchema } from '../../definition/domain/config-schema'
import { claimLease, createRun } from '../../run'
import { createTestLease } from '../../run/data-access/lease.fixtures'
import { createTestRun } from '../../run/data-access/run.fixtures'
import { createTicket, findTicketById } from '../../ticket'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import * as DataAccess from '../data-access'
import { createCommand } from '../data-access'
import { createTestCommand } from '../data-access/command.fixtures'
import type { CurrentRuns } from './dispatch-tickets-use-case.types'
import { executeCommands } from './execute-commands-use-case'

const agentStageId = 'doing'
const idleStageId = 'review'

const config = configSchema.parse(
  createTestConfig({
    stages: [
      { agent: 'dev', id: agentStageId, label: 'Doing' },
      { id: idleStageId, label: 'Review' },
    ],
  })
)

describe('execute-commands-use-case', () => {
  describe('executeCommands', () => {
    let now: number
    let db: ReturnType<typeof createDb>['db']
    let tempDir: ReturnType<typeof createDb>['tempDir']
    let currentRuns: CurrentRuns

    const execute = () => executeCommands(db, { config, currentRuns, now })

    const createVerbCommand = (verb: CommandVerb, ticketId: string | null) =>
      createCommand(db, createTestCommand({ createdAt: now, ticketId, verb }))

    const createTicketInStage = (overrides: Partial<Ticket> = {}) =>
      createTicket(
        db,
        createTestTicket({ stageId: agentStageId, status: TicketStatus.Stalled, ...overrides })
      )

    beforeEach(() => {
      now = freezeClock()
      ;({ db, tempDir } = createDb())
      currentRuns = new Map()
    })

    afterEach(async () => {
      restoreClock()
      await destroyDb({ db, tempDir })
    })

    it('does nothing when no command waits', () => {
      const executeCommandsResult = execute()
      expect(executeCommandsResult).toEqual([])
    })

    it('frees a stalled ticket for a run', () => {
      const ticket = createTicketInStage()
      createVerbCommand(CommandVerb.Run, ticket.id)

      execute()
      const storedTicket = findTicketById(db, ticket.id)

      expect(storedTicket?.status).toBe(TicketStatus.None)
    })

    it('ends the failures of a ticket in a row, so the runs before no longer count', () => {
      const ticket = createTicketInStage({ failureCount: 3, status: TicketStatus.Stalled })
      createVerbCommand(CommandVerb.Run, ticket.id)

      execute()
      const storedTicket = findTicketById(db, ticket.id)

      expect(storedTicket?.failureCount).toBe(0)
    })

    it('ends the reworks of a ticket, so the ones before no longer count', () => {
      const ticket = createTicketInStage({ reworkCount: 3, status: TicketStatus.AwaitingHuman })
      createVerbCommand(CommandVerb.Run, ticket.id)

      execute()
      const storedTicket = findTicketById(db, ticket.id)

      expect(storedTicket?.reworkCount).toBe(0)
    })

    it('frees a ticket that waits for a person', () => {
      const ticket = createTicketInStage({ status: TicketStatus.AwaitingHuman })
      createVerbCommand(CommandVerb.Run, ticket.id)

      execute()
      const storedTicket = findTicketById(db, ticket.id)

      expect(storedTicket?.status).toBe(TicketStatus.None)
    })

    it('keeps the time of the last update when it frees a ticket', () => {
      const ticket = createTicketInStage({ updatedAt: now + 1 })
      createVerbCommand(CommandVerb.Run, ticket.id)

      execute()
      const storedTicket = findTicketById(db, ticket.id)

      expect(storedTicket?.updatedAt).toBe(ticket.updatedAt)
    })

    it('refuses to run a ticket that a run works on', () => {
      const ticket = createTicketInStage({ status: TicketStatus.Working })
      createVerbCommand(CommandVerb.Run, ticket.id)

      const [executedCommand] = execute()

      expect(executedCommand?.error).toBe('A run works on it already.')
    })

    it('refuses to run a ticket a lease holds', () => {
      const ticket = createTicketInStage()
      const { hash } = adoptDefinition(db, createTestDefinition())
      const run = createRun(db, createTestRun({ definitionHash: hash, ticketId: ticket.id }))
      claimLease(db, createTestLease({ runId: run.id, ticketId: ticket.id }))
      createVerbCommand(CommandVerb.Run, ticket.id)

      const [executedCommand] = execute()

      expect(executedCommand?.error).toBe('A run works on it already.')
    })

    it('takes the commands oldest first', () => {
      const ticket = createTicketInStage()
      createCommand(
        db,
        createTestCommand({ createdAt: now, ticketId: ticket.id, verb: CommandVerb.Run })
      )
      createCommand(
        db,
        createTestCommand({ createdAt: now - 1, ticketId: ticket.id, verb: CommandVerb.Cancel })
      )

      const executeCommandsResult = execute()
      const executedVerbs = executeCommandsResult.map(({ command }) => command.verb)

      expect(executedVerbs).toEqual([CommandVerb.Cancel, CommandVerb.Run])
    })

    it('refuses to run a ticket in a stage without an agent', () => {
      const ticket = createTicketInStage({ stageId: idleStageId })
      createVerbCommand(CommandVerb.Run, ticket.id)

      const [executedCommand] = execute()

      expect(executedCommand?.error).toBe('The stage "review" has no agent.')
    })

    it('leaves a refused ticket as it was', () => {
      const ticket = createTicketInStage({ stageId: idleStageId })
      createVerbCommand(CommandVerb.Run, ticket.id)

      execute()
      const storedTicket = findTicketById(db, ticket.id)

      expect(storedTicket?.status).toBe(TicketStatus.Stalled)
    })

    it('cancels the run of the ticket', () => {
      const ticket = createTicketInStage({ status: TicketStatus.Working })
      const cancel = mock()
      currentRuns.set(ticket.id, { cancel, promise: Promise.resolve() })
      createVerbCommand(CommandVerb.Cancel, ticket.id)

      execute()

      expect(cancel).toHaveBeenCalledTimes(1)
    })

    it('refuses to cancel a ticket no run works on', () => {
      const ticket = createTicketInStage()
      createVerbCommand(CommandVerb.Cancel, ticket.id)

      const [executedCommand] = execute()

      expect(executedCommand?.error).toBe('No run works on it.')
    })

    it('marks a command it refused, so it is not taken again', () => {
      const ticket = createTicketInStage()
      createVerbCommand(CommandVerb.Cancel, ticket.id)

      execute()
      const executedAgain = execute()

      expect(executedAgain).toEqual([])
    })

    it.each([
      [CommandVerb.Poke],
      [CommandVerb.OpenBoard],
      [CommandVerb.Refresh],
      [CommandVerb.Shutdown],
    ])('refuses the verb "%s" it does not take yet', verb => {
      createVerbCommand(verb, createTicketInStage().id)

      const [executedCommand] = execute()

      expect(executedCommand?.error).toBe(`The daemon does not take "${verb}" yet.`)
    })

    it('hands back a value outside the known set unchanged', () => {
      const foreignInput = 'foreign' as never
      spyOn(DataAccess, 'dequeueNextCommand').mockReturnValueOnce(
        createTestCommand({ createdAt: now, verb: foreignInput })
      )

      const foreignResult = execute()

      expect(foreignResult).toEqual([foreignInput])
    })

    it('refuses a verb it does not take yet without asking for a ticket', () => {
      createVerbCommand(CommandVerb.Poke, null)

      const [executedCommand] = execute()

      expect(executedCommand?.error).toBe('The daemon does not take "poke" yet.')
    })

    it('refuses a command that names no ticket', () => {
      createVerbCommand(CommandVerb.Run, null)

      const [executedCommand] = execute()

      expect(executedCommand?.error).toBe('It names no ticket the store knows.')
    })
  })
})
