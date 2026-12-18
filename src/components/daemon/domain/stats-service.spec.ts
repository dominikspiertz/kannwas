import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import type { Run } from '../../../db'
import { EventKind, RunOutcome, RunStopReason } from '../../../db'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTestEvent, createTestEventListing } from '../../event/data-access/event.fixtures'
import { VerdictKind } from '../../run'
import { createTestRun, createTestRunListing } from '../../run/data-access/run.fixtures'
import {
  calculateStatsRows,
  calculateWindowStart,
  createStatsEventRows,
  createStatsRunRows,
  pickVerdict,
  summarizeEvent,
  summarizeEvents,
  summarizeRun,
  truncateList,
} from './stats-service'

const secondMs = 1000
const rankedRunCount = 20
const medianRank = 10
const slowRank = 19
const sinceMs = 60_000
const runMs = 30_000
const limit = 2
const minute = 60_000
const evenRunCount = 4
const halfRate = 0.5
const quarterRate = 0.25

const createClosedRun = (durationMs: number, overrides: Partial<Run> = {}) => {
  const { startedAt } = createTestRun()

  return createTestRun({
    agent: 'coder',
    closedAt: startedAt + durationMs,
    outcome: RunOutcome.Advanced,
    stageId: 'doing',
    startedAt,
    stoppedAt: startedAt + durationMs,
    stopReason: RunStopReason.EndTurn,
    ...overrides,
  })
}

const createOpenRun = () => createTestRun({ agent: 'coder', stageId: 'doing' })

describe('stats-service', () => {
  let now: number

  beforeEach(() => {
    now = freezeClock()
  })

  afterEach(() => {
    restoreClock()
  })

  describe('calculateStatsRows', () => {
    it('gives no row for no run', () => {
      const statsRows = calculateStatsRows([])
      expect(statsRows).toEqual([])
    })

    it('gives one row per stage and agent, ordered by stage then agent', () => {
      const runs = [
        createClosedRun(secondMs, { agent: 'tester', stageId: 'test' }),
        createClosedRun(secondMs, { agent: 'reviewer', stageId: 'doing' }),
        createClosedRun(secondMs, { agent: 'coder', stageId: 'doing' }),
        createClosedRun(secondMs, { agent: 'coder', stageId: 'doing' }),
      ]

      const statsRows = calculateStatsRows(runs)
      const stagesAndAgents = statsRows.map(({ agent, stageId }) => [stageId, agent])

      expect(stagesAndAgents).toEqual([
        ['doing', 'coder'],
        ['doing', 'reviewer'],
        ['test', 'tester'],
      ])
    })

    it('counts the runs of a row', () => {
      const runs = [createClosedRun(secondMs), createClosedRun(secondMs), createOpenRun()]

      const [statsRow] = calculateStatsRows(runs)

      expect(statsRow).toMatchObject({ runCount: 3 })
    })

    it('counts the runs that are not closed apart', () => {
      const runs = [createClosedRun(secondMs), createOpenRun()]

      const [statsRow] = calculateStatsRows(runs)

      expect(statsRow).toMatchObject({ openCount: 1 })
    })

    it('counts the runs by outcome', () => {
      const runs = [
        createClosedRun(secondMs),
        createClosedRun(secondMs, { outcome: RunOutcome.Reworked }),
        createClosedRun(secondMs, { outcome: RunOutcome.Failed }),
      ]

      const [statsRow] = calculateStatsRows(runs)

      expect(statsRow).toMatchObject({
        outcomeCounts: {
          [RunOutcome.Advanced]: 1,
          [RunOutcome.Failed]: 1,
          [RunOutcome.Reworked]: 1,
        },
      })
    })

    it('counts the runs by stop reason', () => {
      const runs = [
        createClosedRun(secondMs),
        createClosedRun(secondMs),
        createClosedRun(secondMs, { stopReason: RunStopReason.Error }),
      ]

      const [statsRow] = calculateStatsRows(runs)

      expect(statsRow).toMatchObject({
        stopReasonCounts: { [RunStopReason.EndTurn]: 2, [RunStopReason.Error]: 1 },
      })
    })

    it('takes the rework rate over the runs that have an outcome', () => {
      const runs = [
        createClosedRun(secondMs, { outcome: RunOutcome.Reworked }),
        createClosedRun(secondMs),
        createOpenRun(),
      ]

      const [statsRow] = calculateStatsRows(runs)

      expect(statsRow).toMatchObject({ reworkRate: halfRate })
    })

    it('takes the strand rate over all runs', () => {
      const runs = [
        createClosedRun(secondMs, { stopReason: RunStopReason.Stranded }),
        createClosedRun(secondMs),
        createClosedRun(secondMs),
        createClosedRun(secondMs),
      ]

      const [statsRow] = calculateStatsRows(runs)

      expect(statsRow).toMatchObject({ strandRate: quarterRate })
    })

    it('reads the median by nearest rank', () => {
      const durationsInSeconds = Array.from({ length: rankedRunCount }, (_, index) => index + 1)
      const runs = durationsInSeconds.map(seconds => createClosedRun(seconds * secondMs))

      const [statsRow] = calculateStatsRows(runs)

      expect(statsRow).toMatchObject({ durationP50Ms: medianRank * secondMs })
    })

    it('reads the slow percentile by nearest rank', () => {
      const durationsInSeconds = Array.from({ length: rankedRunCount }, (_, index) => index + 1)
      const runs = durationsInSeconds.map(seconds => createClosedRun(seconds * secondMs))

      const [statsRow] = calculateStatsRows(runs)

      expect(statsRow).toMatchObject({ durationP95Ms: slowRank * secondMs })
    })

    it('gives no duration while no run has stopped', () => {
      const [statsRow] = calculateStatsRows([createOpenRun()])
      const durationP50Ms = statsRow?.durationP50Ms

      expect(durationP50Ms).toBeUndefined()
    })

    it('gives no rework rate while no run has an outcome', () => {
      const [statsRow] = calculateStatsRows([createOpenRun()])
      const reworkRate = statsRow?.reworkRate

      expect(reworkRate).toBeUndefined()
    })

    it('keeps the same agent in two stages as two rows', () => {
      const runs = [
        createClosedRun(secondMs, { agent: 'coder', stageId: 'doing' }),
        createClosedRun(secondMs, { agent: 'coder', stageId: 'review' }),
      ]

      const statsRows = calculateStatsRows(runs)
      const stageIds = statsRows.map(({ stageId }) => stageId)

      expect(stageIds).toEqual(['doing', 'review'])
    })

    it('gives the duration of a single run as both percentiles', () => {
      const runs = [createClosedRun(secondMs)]

      const [statsRow] = calculateStatsRows(runs)

      expect(statsRow).toMatchObject({ durationP50Ms: secondMs, durationP95Ms: secondMs })
    })

    it('takes the lower of the two middle runs as the median of an even number', () => {
      const runs = Array.from({ length: evenRunCount }, (_, index) =>
        createClosedRun((index + 1) * secondMs)
      )

      const [statsRow] = calculateStatsRows(runs)

      expect(statsRow).toMatchObject({ durationP50Ms: 2 * secondMs })
    })

    it('leaves the runs that have not stopped out of the percentiles', () => {
      const runs = [createClosedRun(secondMs), createOpenRun()]

      const [statsRow] = calculateStatsRows(runs)

      expect(statsRow).toMatchObject({ durationP50Ms: secondMs, durationP95Ms: secondMs })
    })

    it('gives a rework rate of 0 when runs have an outcome and none was reworked', () => {
      const runs = [createClosedRun(secondMs), createClosedRun(secondMs)]

      const [statsRow] = calculateStatsRows(runs)

      expect(statsRow).toMatchObject({ reworkRate: 0 })
    })

    it('gives a strand rate of 0 when no run was stranded', () => {
      const runs = [createClosedRun(secondMs)]

      const [statsRow] = calculateStatsRows(runs)

      expect(statsRow).toMatchObject({ strandRate: 0 })
    })

    it('counts every stop reason that occurred, including the ones that are not an end of turn', () => {
      const runs = [
        createClosedRun(secondMs, { stopReason: RunStopReason.Cancelled }),
        createClosedRun(secondMs, { stopReason: RunStopReason.Cancelled }),
        createClosedRun(secondMs, { stopReason: RunStopReason.LeaseLost }),
      ]

      const [statsRow] = calculateStatsRows(runs)

      expect(statsRow).toMatchObject({
        stopReasonCounts: { [RunStopReason.Cancelled]: 2, [RunStopReason.LeaseLost]: 1 },
      })
    })
  })

  describe('calculateWindowStart', () => {
    it('goes back from now by the window', () => {
      const startedFrom = calculateWindowStart({ now, sinceMs })
      expect(startedFrom).toBe(now - sinceMs)
    })

    it('gives no time when the window has no limit', () => {
      const startedFrom = calculateWindowStart({ now })
      expect(startedFrom).toBeUndefined()
    })
  })

  describe('truncateList', () => {
    it('keeps a list that fits within the limit', () => {
      const { isTruncated } = truncateList(['first', 'second'], limit)
      expect(isTruncated).toBe(false)
    })

    it('says that a longer list was cut', () => {
      const { isTruncated } = truncateList(['first', 'second', 'third'], limit)
      expect(isTruncated).toBe(true)
    })

    it('drops the rows beyond the limit', () => {
      const { rows } = truncateList(['first', 'second', 'third'], limit)
      expect(rows).toEqual(['first', 'second'])
    })

    it('keeps an empty list as it is', () => {
      const { isTruncated, rows } = truncateList([], limit)

      expect([isTruncated, rows]).toEqual([false, []])
    })
  })

  describe('createStatsRunRows', () => {
    it('takes the duration from the start to the stop of the run', () => {
      const listing = createTestRunListing({ startedAt: now, stoppedAt: now + runMs })

      const [statsRunRow] = createStatsRunRows([listing])

      expect(statsRunRow).toMatchObject({ durationMs: runMs })
    })

    it('gives no duration while the run has not stopped', () => {
      const listing = createTestRunListing({ stoppedAt: null })

      const [statsRunRow] = createStatsRunRows([listing])
      const durationMs = statsRunRow?.durationMs

      expect(durationMs).toBeUndefined()
    })

    it('keeps the definition the run ran under and the ticket it worked on', () => {
      const listing = createTestRunListing({ definitionHash: 'hash-1', ticketExternalId: 'TASK-9' })

      const [statsRunRow] = createStatsRunRows([listing])

      expect(statsRunRow).toMatchObject({ definitionHash: 'hash-1', ticketExternalId: 'TASK-9' })
    })

    it('gives one row per listing, in the order it got them', () => {
      const listings = [createTestRunListing(), createTestRunListing(), createTestRunListing()]

      const statsRunRows = createStatsRunRows(listings)
      const runIds = statsRunRows.map(({ id }) => id)

      expect(runIds).toEqual(listings.map(({ id }) => id))
    })

    it('leaves the closing time out of the row', () => {
      const [statsRunRow] = createStatsRunRows([createTestRunListing()])
      const hasClosedAt = !!statsRunRow && 'closedAt' in statsRunRow

      expect(hasClosedAt).toBe(false)
    })
  })

  describe('createStatsEventRows', () => {
    it('reads the line of a tool call from its payload', () => {
      const listing = createTestEventListing({
        kind: EventKind.ToolCall,
        payload: JSON.stringify({ title: 'Read file' }),
      })

      const [statsEventRow] = createStatsEventRows([listing])

      expect(statsEventRow).toMatchObject({ summary: 'Read file' })
    })

    it('leaves out an event that has no line a person can read', () => {
      const listing = createTestEventListing({ kind: EventKind.Message })

      const statsEventRows = createStatsEventRows([listing])

      expect(statsEventRows).toEqual([])
    })

    it('leaves the payload out of the row', () => {
      const listing = createTestEventListing({ kind: EventKind.ToolCall })

      const [statsEventRow] = createStatsEventRows([listing])
      const hasPayload = !!statsEventRow && 'payload' in statsEventRow

      expect(hasPayload).toBe(false)
    })

    it('keeps the order of the events and leaves out only the ones without a line', () => {
      const listings = [
        createTestEventListing({
          kind: EventKind.ToolCall,
          payload: JSON.stringify({ title: 'first' }),
        }),
        createTestEventListing({ kind: EventKind.Message }),
        createTestEventListing({
          kind: EventKind.Report,
          payload: JSON.stringify({ reason: 'third' }),
        }),
      ]

      const statsEventRows = createStatsEventRows(listings)
      const summaries = statsEventRows.map(({ summary }) => summary)

      expect(summaries).toEqual(['first', 'third'])
    })

    it('keeps the ticket, stage and agent of the run on the row', () => {
      const listing = createTestEventListing({
        agent: 'tester',
        kind: EventKind.ToolCall,
        stageId: 'review',
        ticketExternalId: 'TASK-9',
      })

      const [statsEventRow] = createStatsEventRows([listing])

      expect(statsEventRow).toMatchObject({
        agent: 'tester',
        stageId: 'review',
        ticketExternalId: 'TASK-9',
      })
    })
  })

  describe('pickVerdict', () => {
    it.each([
      [
        'the verdict the agent gave',
        EventKind.Report,
        { verdict: { verdict: VerdictKind.Question } },
        VerdictKind.Question,
      ],
      [
        'nothing for a judgment without a verdict',
        EventKind.Report,
        { outcome: RunOutcome.Halted, reason: 'No block.' },
        undefined,
      ],
      [
        'nothing for a run without a judgment',
        EventKind.ToolCall,
        { title: 'Read a.ts' },
        undefined,
      ],
    ])('gives %s', (_, kind, payload, expectedVerdict) => {
      const event = createTestEvent({ kind, payload: JSON.stringify(payload) })

      const verdict = pickVerdict([event])

      expect(verdict).toBe(expectedVerdict)
    })
  })

  describe('summarizeRun', () => {
    it('measures a stopped run from its start to its stop', () => {
      const run = createTestRun({ startedAt: now - minute, stoppedAt: now })

      const { durationMs } = summarizeRun(run)

      expect(durationMs).toBe(minute)
    })

    it('gives no duration while the run has not stopped', () => {
      const run = createTestRun({ startedAt: now - minute, stoppedAt: null })

      const { durationMs } = summarizeRun(run)

      expect(durationMs).toBeUndefined()
    })

    it('keeps the first line of the error', () => {
      const run = createTestRun({
        error: 'The harness ended.\n  at run (acp.ts:1)',
        outcome: RunOutcome.Failed,
        stopReason: RunStopReason.Error,
      })

      const { firstErrorLine } = summarizeRun(run)

      expect(firstErrorLine).toBe('The harness ended.')
    })

    it('leaves the error out of a run that has none', () => {
      const runDetails = summarizeRun(createTestRun({ error: null }))
      expect(runDetails).not.toHaveProperty('firstErrorLine')
    })
  })

  describe('summarizeEvent', () => {
    it('folds the whitespace of a line onto one line', () => {
      const event = createTestEvent({
        kind: EventKind.ToolCall,
        payload: JSON.stringify({ title: '  Edit   a.ts\n\tagain  ' }),
      })

      const summary = summarizeEvent(event)

      expect(summary).toBe('Edit a.ts again')
    })

    it('gives nothing for a kind that has no line a person can read', () => {
      const event = createTestEvent({ kind: EventKind.Thought })

      const summary = summarizeEvent(event)

      expect(summary).toBeUndefined()
    })

    it('gives an empty line for a payload that is not JSON', () => {
      const event = createTestEvent({ kind: EventKind.ToolDenied, payload: 'not json' })

      const summary = summarizeEvent(event)

      expect(summary).toBe('')
    })
  })

  describe('summarizeEvents', () => {
    it.each([
      [
        'a tool call by its title, on one line',
        EventKind.ToolCall,
        { sessionUpdate: 'tool_call', title: 'Run\nbun test' },
        'Run bun test',
      ],
      ['a refused tool by its name', EventKind.ToolDenied, { tool: 'WebFetch' }, 'WebFetch'],
      [
        'a refused tool by its name and the title of the call',
        EventKind.ToolDenied,
        { title: 'cat a.md', tool: 'Bash' },
        'Bash: cat a.md',
      ],
      [
        'a refused tool once when the title of the call is its name',
        EventKind.ToolDenied,
        { title: 'Bash', tool: 'Bash' },
        'Bash',
      ],
      [
        'a judgment by its reason',
        EventKind.Report,
        { outcome: 'halted', reason: 'No block.' },
        'No block.',
      ],
      ['a payload without the field it reads as nothing', EventKind.ToolCall, {}, ''],
    ])('sums up %s', (_, kind, payload, summary) => {
      const event = createTestEvent({ kind, payload: JSON.stringify(payload) })

      const [eventDetails] = summarizeEvents([event])

      expect(eventDetails?.summary).toBe(summary)
    })

    it('sums up a payload that is not JSON as nothing', () => {
      const event = createTestEvent({ kind: EventKind.ToolCall, payload: '{' })

      const [eventDetails] = summarizeEvents([event])

      expect(eventDetails?.summary).toBe('')
    })

    it.each([
      EventKind.Message,
      EventKind.Thought,
      EventKind.ToolResult,
      EventKind.Plan,
      EventKind.BoardWrite,
      EventKind.Note,
    ])('leaves out an event of the kind %s', kind => {
      const eventDetails = summarizeEvents([createTestEvent({ kind })])
      expect(eventDetails).toEqual([])
    })
  })
})
