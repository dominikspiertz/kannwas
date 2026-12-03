import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import type { Run } from '../../../db'
import { EventKind, RunOutcome, RunStopReason } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { withStore } from '../../../shared/utils/testing/store'
import { BoardSourceState } from '../../board'
import { createTestBoard } from '../../board/domain/board.fixtures'
import { adoptDefinition, findCurrentDefinition, initProject } from '../../definition'
import { createTestDefinition } from '../../definition/data-access/definition.fixtures'
import { createEvent } from '../../event'
import { createTestEvent } from '../../event/data-access/event.fixtures'
import { createRun } from '../../run'
import { createTestRun } from '../../run/data-access/run.fixtures'
import type { Ticket } from '../../ticket'
import { createTicket } from '../../ticket'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import { showStatsEvents } from './show-stats-events-use-case'
import { StatsError } from './stats.errors'

const hourMs = 3_600_000
const twoHoursMs = 7_200_000
const threeHoursMs = 10_800_000
const limit = 2

describe('show-stats-events-use-case', () => {
  let projectDir: FilePath
  let now: number
  let ticket: Ticket
  let otherTicket: Ticket
  let definitionHash: string
  let otherDefinitionHash: string

  const createRunOf = (
    ticketId: Ticket['id'],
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
          definitionHash: runDefinitionHash,
          outcome: RunOutcome.Advanced,
          stageId,
          stopReason: RunStopReason.EndTurn,
          ticketId,
        })
      )
    )

  const createEventOf = (runId: string, at: number, kind: EventKind, text = 'Read file') =>
    withStore(projectDir, store =>
      createEvent(
        store,
        createTestEvent({
          at,
          kind,
          // every kind keeps its line in another field, so one payload serves them all
          payload: JSON.stringify({ reason: text, title: text, tool: text }),
          runId,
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

  describe('showStatsEvents', () => {
    it('lists the newest events first, each with the line a person reads', async () => {
      const run = createRunOf(ticket.id)
      createEventOf(run.id, now - twoHoursMs, EventKind.ToolCall, 'First call')
      createEventOf(run.id, now - hourMs, EventKind.ToolCall, 'Second call')

      const { rows } = await showStatsEvents({ limit, now, projectDir })
      const summaries = rows.map(({ summary }) => summary)

      expect(summaries).toEqual(['Second call', 'First call'])
    })

    it('names the ticket as the board names it', async () => {
      const run = createRunOf(ticket.id)
      createEventOf(run.id, now - hourMs, EventKind.ToolCall)

      const {
        rows: [row],
      } = await showStatsEvents({ limit, now, projectDir })

      expect(row).toMatchObject({ ticketExternalId: ticket.externalId })
    })

    it('leaves out an event that has no line a person can read', async () => {
      const run = createRunOf(ticket.id)
      createEventOf(run.id, now - hourMs, EventKind.Message)

      const { rows } = await showStatsEvents({ limit, now, projectDir })

      expect(rows).toEqual([])
    })

    it('lists only the events of the ticket it is given by its id on the board', async () => {
      const run = createRunOf(ticket.id)
      const otherRun = createRunOf(otherTicket.id)
      createEventOf(run.id, now - hourMs, EventKind.ToolCall)
      createEventOf(otherRun.id, now - hourMs, EventKind.ToolCall)

      const { rows } = await showStatsEvents({
        limit,
        now,
        projectDir,
        ticketExternalId: ticket.externalId.toLowerCase(),
      })
      const runIds = rows.map(({ runId }) => runId)

      expect(runIds).toEqual([run.id])
    })

    it('lists only the events of the run it is given', async () => {
      const run = createRunOf(ticket.id)
      const otherRun = createRunOf(ticket.id)
      createEventOf(run.id, now - hourMs, EventKind.ToolCall)
      createEventOf(otherRun.id, now - hourMs, EventKind.ToolCall)

      const { rows } = await showStatsEvents({ limit, now, projectDir, runId: otherRun.id })
      const runIds = rows.map(({ runId }) => runId)

      expect(runIds).toEqual([otherRun.id])
    })

    it('lists only the events of runs in the stage', async () => {
      const run = createRunOf(ticket.id, { stageId: 'review' })
      const otherRun = createRunOf(ticket.id)
      createEventOf(run.id, now - hourMs, EventKind.ToolCall)
      createEventOf(otherRun.id, now - hourMs, EventKind.ToolCall)

      const { rows } = await showStatsEvents({ limit, now, projectDir, stageId: 'review' })
      const runIds = rows.map(({ runId }) => runId)

      expect(runIds).toEqual([run.id])
    })

    it('lists only the events of runs of the agent', async () => {
      const run = createRunOf(ticket.id, { agent: 'tester' })
      const otherRun = createRunOf(ticket.id, { agent: 'coder' })
      createEventOf(run.id, now - hourMs, EventKind.ToolCall)
      createEventOf(otherRun.id, now - hourMs, EventKind.ToolCall)

      const { rows } = await showStatsEvents({ agent: 'tester', limit, now, projectDir })
      const agents = rows.map(({ agent }) => agent)

      expect(agents).toEqual(['tester'])
    })

    it('lists only the events of runs under the definition', async () => {
      const run = createRunOf(ticket.id, { definitionHash: otherDefinitionHash })
      const otherRun = createRunOf(ticket.id)
      createEventOf(run.id, now - hourMs, EventKind.ToolCall)
      createEventOf(otherRun.id, now - hourMs, EventKind.ToolCall)

      const { rows } = await showStatsEvents({
        definitionHash: otherDefinitionHash,
        limit,
        now,
        projectDir,
      })
      const runIds = rows.map(({ runId }) => runId)

      expect(runIds).toEqual([run.id])
    })

    it('names the stage and the agent of the run on each event', async () => {
      const run = createRunOf(ticket.id, { agent: 'tester', stageId: 'review' })
      createEventOf(run.id, now - hourMs, EventKind.ToolCall)

      const {
        rows: [row],
      } = await showStatsEvents({ limit, now, projectDir })

      expect(row).toMatchObject({ agent: 'tester', stageId: 'review' })
    })

    it('folds the whitespace of a line onto one line', async () => {
      const run = createRunOf(ticket.id)
      createEventOf(run.id, now - hourMs, EventKind.ToolCall, 'Edit   src/a.ts\n  again')

      const {
        rows: [row],
      } = await showStatsEvents({ limit, now, projectDir })

      expect(row).toMatchObject({ summary: 'Edit src/a.ts again' })
    })

    it('leaves the payload out of every row', async () => {
      const run = createRunOf(ticket.id)
      createEventOf(run.id, now - hourMs, EventKind.ToolCall, 'secret prompt text')

      const { rows } = await showStatsEvents({ limit, now, projectDir })
      const hasPayload = rows.some(row => 'payload' in row)

      expect(hasPayload).toBe(false)
    })

    it('lists only the events of the kind', async () => {
      const run = createRunOf(ticket.id)
      createEventOf(run.id, now - hourMs, EventKind.ToolCall)
      createEventOf(run.id, now - hourMs, EventKind.ToolDenied)

      const { rows } = await showStatsEvents({
        kind: EventKind.ToolDenied,
        limit,
        now,
        projectDir,
      })
      const kinds = rows.map(({ kind }) => kind)

      expect(kinds).toEqual([EventKind.ToolDenied])
    })

    it('lists only the events that happened within since', async () => {
      const run = createRunOf(ticket.id)
      createEventOf(run.id, now - hourMs, EventKind.ToolCall, 'Recent call')
      createEventOf(run.id, now - threeHoursMs, EventKind.ToolCall, 'Old call')

      const { rows } = await showStatsEvents({ limit, now, projectDir, sinceMs: twoHoursMs })
      const summaries = rows.map(({ summary }) => summary)

      expect(summaries).toEqual(['Recent call'])
    })

    it('says that the list was cut when more events match than the limit', async () => {
      const run = createRunOf(ticket.id)
      createEventOf(run.id, now - threeHoursMs, EventKind.ToolCall)
      createEventOf(run.id, now - twoHoursMs, EventKind.ToolCall)
      createEventOf(run.id, now - hourMs, EventKind.ToolCall)

      const { isTruncated } = await showStatsEvents({ limit, now, projectDir })

      expect(isTruncated).toBe(true)
    })

    it('lists no more events than the limit when the list was cut', async () => {
      const run = createRunOf(ticket.id)
      createEventOf(run.id, now - threeHoursMs, EventKind.ToolCall)
      createEventOf(run.id, now - twoHoursMs, EventKind.ToolCall)
      createEventOf(run.id, now - hourMs, EventKind.ToolCall)

      const { rows } = await showStatsEvents({ limit, now, projectDir })
      const rowCount = rows.length

      expect(rowCount).toBe(limit)
    })

    it('says that the list was not cut when exactly as many events match as the limit', async () => {
      const run = createRunOf(ticket.id)
      createEventOf(run.id, now - twoHoursMs, EventKind.ToolCall)
      createEventOf(run.id, now - hourMs, EventKind.ToolCall)

      const { isTruncated } = await showStatsEvents({ limit, now, projectDir })

      expect(isTruncated).toBe(false)
    })

    it('lists an event that happened exactly at the start of the window', async () => {
      const run = createRunOf(ticket.id)
      createEventOf(run.id, now - twoHoursMs, EventKind.ToolCall, 'Boundary call')

      const { rows } = await showStatsEvents({ limit, now, projectDir, sinceMs: twoHoursMs })
      const summaries = rows.map(({ summary }) => summary)

      expect(summaries).toEqual(['Boundary call'])
    })

    it('lists the reports of the runs when the kind is report', async () => {
      const run = createRunOf(ticket.id)
      createEventOf(run.id, now - hourMs, EventKind.ToolCall)
      createEventOf(run.id, now - hourMs, EventKind.Report, 'Done')

      const { rows } = await showStatsEvents({ kind: EventKind.Report, limit, now, projectDir })
      const summaries = rows.map(({ summary }) => summary)

      expect(summaries).toEqual(['Done'])
    })

    it('refuses a ticket the store does not know', async () => {
      const showUnknown = showStatsEvents({ limit, now, projectDir, ticketExternalId: 'NOPE-1' })
      await expect(showUnknown).rejects.toThrow(StatsError)
    })
  })
})
