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
import { showStatsRuns } from './show-stats-runs-use-case'
import { StatsError } from './stats.errors'

const hourMs = 3_600_000
const twoHoursMs = 7_200_000
const threeHoursMs = 10_800_000
const runMs = 60_000
const limit = 2

describe('show-stats-runs-use-case', () => {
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
      outcome = RunOutcome.Advanced,
      stageId = 'to-do',
    }: Partial<Pick<Run, 'agent' | 'definitionHash' | 'stageId'>> & { outcome?: RunOutcome } = {}
  ) =>
    withStore(projectDir, store =>
      createRun(
        store,
        createTestRun({
          agent,
          closedAt: startedAt + runMs,
          definitionHash: runDefinitionHash,
          outcome,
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

  describe('showStatsRuns', () => {
    it('lists the newest runs first', async () => {
      const olderRun = createClosedRun(ticket.id, now - twoHoursMs)
      const newerRun = createClosedRun(ticket.id, now - hourMs)

      const { rows } = await showStatsRuns({ limit, now, projectDir })
      const runIds = rows.map(({ id }) => id)

      expect(runIds).toEqual([newerRun.id, olderRun.id])
    })

    it('names the ticket as the board names it', async () => {
      createClosedRun(ticket.id, now - hourMs)

      const {
        rows: [row],
      } = await showStatsRuns({ limit, now, projectDir })

      expect(row).toMatchObject({ ticketExternalId: ticket.externalId })
    })

    it('takes the duration from the start to the stop', async () => {
      createClosedRun(ticket.id, now - hourMs)

      const {
        rows: [row],
      } = await showStatsRuns({ limit, now, projectDir })

      expect(row).toMatchObject({ durationMs: runMs })
    })

    it('lists only the runs of the ticket it is given by its id on the board', async () => {
      const run = createClosedRun(ticket.id, now - hourMs)
      createClosedRun(otherTicket.id, now - hourMs)

      const { rows } = await showStatsRuns({
        limit,
        now,
        projectDir,
        ticketExternalId: ticket.externalId.toLowerCase(),
      })
      const runIds = rows.map(({ id }) => id)

      expect(runIds).toEqual([run.id])
    })

    it('lists only the runs with the outcome', async () => {
      const run = createClosedRun(ticket.id, now - hourMs, { outcome: RunOutcome.Reworked })
      createClosedRun(ticket.id, now - hourMs, { outcome: RunOutcome.Failed })

      const { rows } = await showStatsRuns({ limit, now, outcome: RunOutcome.Reworked, projectDir })
      const runIds = rows.map(({ id }) => id)

      expect(runIds).toEqual([run.id])
    })

    it('lists only the runs of the stage', async () => {
      const run = createClosedRun(ticket.id, now - hourMs, { stageId: 'review' })
      createClosedRun(ticket.id, now - hourMs)

      const { rows } = await showStatsRuns({ limit, now, projectDir, stageId: 'review' })
      const runIds = rows.map(({ id }) => id)

      expect(runIds).toEqual([run.id])
    })

    it('lists only the runs of the agent', async () => {
      const run = createClosedRun(ticket.id, now - hourMs, { agent: 'tester' })
      createClosedRun(ticket.id, now - hourMs, { agent: 'coder' })

      const { rows } = await showStatsRuns({ agent: 'tester', limit, now, projectDir })
      const runIds = rows.map(({ id }) => id)

      expect(runIds).toEqual([run.id])
    })

    it('lists only the runs under the definition, naming the hash on each', async () => {
      const run = createClosedRun(ticket.id, now - hourMs, { definitionHash: otherDefinitionHash })
      createClosedRun(ticket.id, now - hourMs)

      const { rows } = await showStatsRuns({
        definitionHash: otherDefinitionHash,
        limit,
        now,
        projectDir,
      })
      const listed = rows.map(({ definitionHash: hash, id }) => [id, hash])

      expect(listed).toEqual([[run.id, otherDefinitionHash]])
    })

    it('narrows by the ticket and the outcome together', async () => {
      const run = createClosedRun(ticket.id, now - hourMs, { outcome: RunOutcome.Reworked })
      createClosedRun(otherTicket.id, now - hourMs, { outcome: RunOutcome.Reworked })
      createClosedRun(ticket.id, now - hourMs, { outcome: RunOutcome.Advanced })

      const { rows } = await showStatsRuns({
        limit,
        now,
        outcome: RunOutcome.Reworked,
        projectDir,
        ticketExternalId: ticket.externalId,
      })
      const runIds = rows.map(({ id }) => id)

      expect(runIds).toEqual([run.id])
    })

    it('lists no run for a window that no run started in', async () => {
      createClosedRun(ticket.id, now - threeHoursMs)

      const { rows } = await showStatsRuns({ limit, now, projectDir, sinceMs: hourMs })

      expect(rows).toEqual([])
    })

    it('lists only the runs that started within since', async () => {
      const run = createClosedRun(ticket.id, now - hourMs)
      createClosedRun(ticket.id, now - threeHoursMs)

      const { rows } = await showStatsRuns({ limit, now, projectDir, sinceMs: twoHoursMs })
      const runIds = rows.map(({ id }) => id)

      expect(runIds).toEqual([run.id])
    })

    it('says that the list was cut when more runs match than the limit', async () => {
      createClosedRun(ticket.id, now - threeHoursMs)
      createClosedRun(ticket.id, now - twoHoursMs)
      createClosedRun(ticket.id, now - hourMs)

      const { isTruncated } = await showStatsRuns({ limit, now, projectDir })

      expect(isTruncated).toBe(true)
    })

    it('lists no more runs than the limit when the list was cut', async () => {
      createClosedRun(ticket.id, now - threeHoursMs)
      createClosedRun(ticket.id, now - twoHoursMs)
      createClosedRun(ticket.id, now - hourMs)

      const { rows } = await showStatsRuns({ limit, now, projectDir })
      const rowCount = rows.length

      expect(rowCount).toBe(limit)
    })

    it('lists a run that started exactly at the start of the window', async () => {
      const run = createClosedRun(ticket.id, now - twoHoursMs)

      const { rows } = await showStatsRuns({ limit, now, projectDir, sinceMs: twoHoursMs })
      const runIds = rows.map(({ id }) => id)

      expect(runIds).toEqual([run.id])
    })

    it('says that the list was not cut when the runs fit the limit', async () => {
      createClosedRun(ticket.id, now - hourMs)

      const { isTruncated } = await showStatsRuns({ limit, now, projectDir })

      expect(isTruncated).toBe(false)
    })

    it('refuses a ticket the store does not know', async () => {
      const showUnknown = showStatsRuns({ limit, now, projectDir, ticketExternalId: 'NOPE-1' })
      await expect(showUnknown).rejects.toThrow(StatsError)
    })
  })
})
