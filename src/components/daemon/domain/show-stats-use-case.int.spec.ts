import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { RunOutcome, RunStopReason } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { withStore } from '../../../shared/utils/testing/store'
import { BoardSourceState } from '../../board'
import { createTestBoard } from '../../board/domain/board.fixtures'
import { findCurrentDefinition, initProject } from '../../definition'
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

  const createClosedRun = (ticketId: Ticket['id'], startedAt: number, agent = 'coder') =>
    withStore(projectDir, store =>
      createRun(
        store,
        createTestRun({
          agent,
          closedAt: startedAt + runMs,
          definitionHash,
          outcome: RunOutcome.Advanced,
          stageId: 'to-do',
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
      createClosedRun(ticket.id, now - hourMs, 'coder')
      createClosedRun(ticket.id, now - hourMs, 'tester')

      const { rows } = await showStats({ agent: 'tester', now, projectDir })
      const agents = rows.map(({ agent }) => agent)

      expect(agents).toEqual(['tester'])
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
