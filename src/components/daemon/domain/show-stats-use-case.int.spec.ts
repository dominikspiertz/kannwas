import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import type { Run } from '../../../db'
import { RunOutcome, RunStopReason } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { withStore } from '../../../shared/utils/testing/store'
import { BoardSourceState } from '../../board'
import { createTestBoard } from '../../board/domain/board.fixtures'
import { adoptDefinition, findCurrentDefinition, initProject } from '../../definition'
import { createTestDefinition } from '../../definition/data-access/definition.fixtures'
import { createRun } from '../../run'
import { createTestRun } from '../../run/data-access/run.fixtures'
import type { Ticket } from '../../ticket'
import { createTicket } from '../../ticket'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import { showStats } from './show-stats-use-case'
import { StatsError } from './stats.errors'

const hourMs = 3_600_000
const twoHoursMs = 7_200_000
const threeHoursMs = 10_800_000
const runMs = 60_000

describe('show-stats-use-case', () => {
  let projectDir: FilePath
  let now: number
  let ticket: Ticket
  let otherTicket: Ticket
  let definitionHash: string
  let otherDefinitionHash: string

  const createClosedRun = (
    ticketId: Ticket['id'],
    startedAt: number,
    {
      agent = 'coder',
      definitionHash: runDefinitionHash = definitionHash,
      stageId = 'to-do',
    }: Partial<Pick<Run, 'agent' | 'definitionHash' | 'stageId'>> = {}
  ) =>
    withStore(projectDir, store =>
      createRun(
        store,
        createTestRun({
          agent,
          closedAt: startedAt + runMs,
          definitionHash: runDefinitionHash,
          outcome: RunOutcome.Advanced,
          stageId,
          startedAt,
          stoppedAt: startedAt + runMs,
          stopReason: RunStopReason.EndTurn,
          ticketId,
        })
      )
    )

  beforeEach(async () => {
    now = freezeClock()
    projectDir = createTempDir()

    const board = createTestBoard({
      source: { state: BoardSourceState.Found, statuses: ['To Do', 'Done'] },
    })

    await initProject({ chooseBoard: async () => board, now, projectDir })

    const definition = withStore(projectDir, store => findCurrentDefinition(store))

    if (!definition) {
      throw new Error('init adopted no definition')
    }

    definitionHash = definition.hash

    const otherDefinition = createTestDefinition()
    withStore(projectDir, store => adoptDefinition(store, otherDefinition))
    otherDefinitionHash = otherDefinition.hash

    ticket = withStore(projectDir, store =>
      createTicket(store, createTestTicket({ stageId: 'to-do' }))
    )

    otherTicket = withStore(projectDir, store =>
      createTicket(store, createTestTicket({ stageId: 'to-do' }))
    )
  })

  afterEach(async () => {
    restoreClock()
    await destroyTempDir(projectDir)
  })

  describe('showStats', () => {
    it('counts the runs of every ticket without a filter', async () => {
      createClosedRun(ticket.id, now - hourMs)
      createClosedRun(otherTicket.id, now - hourMs)

      const {
        rows: [row],
      } = await showStats({ now, projectDir })

      expect(row).toMatchObject({ runCount: 2 })
    })

    it('counts only the runs of the ticket it is given by its id on the board', async () => {
      createClosedRun(ticket.id, now - hourMs)
      createClosedRun(otherTicket.id, now - hourMs)

      const {
        rows: [row],
      } = await showStats({ now, projectDir, ticketExternalId: ticket.externalId })

      expect(row).toMatchObject({ runCount: 1 })
    })

    it('finds the ticket by an id that differs from the board in case only', async () => {
      createClosedRun(ticket.id, now - hourMs)

      const {
        rows: [row],
      } = await showStats({ now, projectDir, ticketExternalId: ticket.externalId.toLowerCase() })

      expect(row).toMatchObject({ runCount: 1 })
    })

    it('counts only the runs that started within since', async () => {
      createClosedRun(ticket.id, now - threeHoursMs)
      createClosedRun(ticket.id, now - hourMs)

      const {
        rows: [row],
      } = await showStats({ now, projectDir, sinceMs: twoHoursMs })

      expect(row).toMatchObject({ runCount: 1 })
    })

    it('keeps the rows of an agent apart from the rows of another', async () => {
      createClosedRun(ticket.id, now - hourMs, { agent: 'coder' })
      createClosedRun(ticket.id, now - hourMs, { agent: 'tester' })

      const { rows } = await showStats({ agent: 'tester', now, projectDir })
      const agents = rows.map(({ agent }) => agent)

      expect(agents).toEqual(['tester'])
    })

    it('counts only the runs of the stage', async () => {
      createClosedRun(ticket.id, now - hourMs, { stageId: 'review' })
      createClosedRun(ticket.id, now - hourMs)

      const { rows } = await showStats({ now, projectDir, stageId: 'review' })
      const stageIds = rows.map(({ stageId }) => stageId)

      expect(stageIds).toEqual(['review'])
    })

    it('counts only the runs under the definition', async () => {
      createClosedRun(ticket.id, now - hourMs, { definitionHash: otherDefinitionHash })
      createClosedRun(ticket.id, now - hourMs)

      const {
        rows: [row],
      } = await showStats({ definitionHash: otherDefinitionHash, now, projectDir })

      expect(row).toMatchObject({ runCount: 1 })
    })

    it('keeps a stage and an agent of one definition apart from the rest', async () => {
      createClosedRun(ticket.id, now - hourMs, { agent: 'tester', stageId: 'review' })
      createClosedRun(ticket.id, now - hourMs, { agent: 'coder', stageId: 'review' })
      createClosedRun(ticket.id, now - hourMs, { agent: 'tester', stageId: 'to-do' })

      const { rows } = await showStats({ agent: 'tester', now, projectDir, stageId: 'review' })
      const stagesAndAgents = rows.map(({ agent, stageId }) => [stageId, agent])

      expect(stagesAndAgents).toEqual([['review', 'tester']])
    })

    it('counts the runs of a ticket in the stage the ticket is not in now', async () => {
      createClosedRun(ticket.id, now - hourMs, { stageId: 'review' })

      const { rows } = await showStats({
        now,
        projectDir,
        ticketExternalId: ticket.externalId,
      })
      const stageIds = rows.map(({ stageId }) => stageId)

      expect(stageIds).toEqual(['review'])
    })

    it('returns the window it counted', async () => {
      const { sinceMs } = await showStats({ now, projectDir, sinceMs: twoHoursMs })
      expect(sinceMs).toBe(twoHoursMs)
    })

    it('refuses a ticket the store does not know', async () => {
      const showUnknown = showStats({ now, projectDir, ticketExternalId: 'NOPE-1' })
      await expect(showUnknown).rejects.toThrow(StatsError)
    })
  })
})
