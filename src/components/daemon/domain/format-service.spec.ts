import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { EventKind, RunOutcome, RunStopReason, TicketStatus } from '../../../db'
import { Separator } from '../../../shared/utils'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { VerdictKind } from '../../run'
import { DispatchState } from './dispatch-service.types'
import {
  formatStats,
  formatStatsEvents,
  formatStatsRuns,
  formatTicketDetails,
} from './format-service'
import {
  createTestStatsEventRow,
  createTestStatsRow,
  createTestStatsRunRow,
} from './stats.fixtures'
import {
  createTestTicketDetails,
  createTestTicketDetailsEvent,
  createTestTicketDetailsRun,
} from './ticket-details.fixtures'

const second = 1000
const minute = 60 * second
const threeSeconds = 3000
const failureCount = 2
const attempt = 2
const weekMs = 604_800_000
const slowRunMs = 300_000
const middleRunMs = 90_000
const runCount = 4
const reworkRate = 0.25
const runStartedAt = Date.parse('2026-12-03T09:30:00.000Z')
const runMs = 90_000
const limit = 2
const thirdRate = 0.333
const dashColumnCount = 3

describe('format-service', () => {
  let now: number

  beforeEach(() => {
    now = freezeClock()
  })

  afterEach(() => {
    restoreClock()
  })

  describe('formatTicketDetails', () => {
    it('shows a stalled ticket, why it stands there and its newest run with its events', () => {
      const startedAt = now - minute
      const ticketDetails = createTestTicketDetails({
        condition:
          'Stalled: it failed 2 runs in a row. Nothing runs on it until a person clears it. "kannwas run TASK-1" starts the agent of its stage again.',
        dispatchState: DispatchState.Stalled,
        externalId: 'TASK-1',
        failureCount,
        reworkCount: 0,
        run: createTestTicketDetailsRun({
          agent: 'dev',
          attempt,
          durationMs: threeSeconds,
          events: [
            createTestTicketDetailsEvent({
              at: startedAt,
              kind: EventKind.ToolCall,
              summary: 'Read README.md',
            }),
            createTestTicketDetailsEvent({
              at: startedAt + 2 * second,
              kind: EventKind.ToolDenied,
              summary: 'WebFetch',
            }),
            createTestTicketDetailsEvent({
              at: startedAt + minute,
              kind: EventKind.Report,
              summary: 'The agent ended without a verdict.',
            }),
          ],
          firstErrorLine: 'The model "nope" is not offered.',
          outcome: RunOutcome.Failed,
          stageId: 'doing',
          startedAt,
          stopReason: RunStopReason.AgentUnavailable,
        }),
        stageId: 'doing',
        status: TicketStatus.Stalled,
      })

      const text = formatTicketDetails(ticketDetails)

      expect(text).toMatchInlineSnapshot(`
        "TASK-1
          Stage     doing
          Status    stalled
          Failures  2 in a row
          Reworks   0

        Stalled: it failed 2 runs in a row. Nothing runs on it until a person clears it. "kannwas run TASK-1" starts the agent of its stage again.

        Newest run
          Attempt      2
          Agent        dev
          Stage        doing
          Outcome      failed
          Verdict      none
          Stop reason  agent_unavailable
          Duration     3s
          Error        The model "nope" is not offered.

        Tool calls, refused tools and the judgment, by time since the run started
          +0ms  tool_call    Read README.md
          +2s   tool_denied  WebFetch
          +1m   report       The agent ended without a verdict."
      `)
    })

    it('shows the outcome of a run that is still open as running', () => {
      const ticketDetails = createTestTicketDetails({
        run: createTestTicketDetailsRun({ outcome: null, stopReason: null }),
      })

      const text = formatTicketDetails(ticketDetails)

      expect(text).toContain('Outcome   running')
    })

    it.each([
      ['the verdict the agent gave', VerdictKind.Question, 'Verdict      question'],
      ['none for a run without a valid verdict', undefined, 'Verdict      none'],
    ])('shows %s', (_, verdict, verdictLine) => {
      const ticketDetails = createTestTicketDetails({
        run: createTestTicketDetailsRun({
          outcome: RunOutcome.Halted,
          stopReason: RunStopReason.EndTurn,
          verdict,
        }),
      })

      const text = formatTicketDetails(ticketDetails)

      expect(text).toContain(verdictLine)
    })

    it('leaves the verdict out of a run that is still open', () => {
      const ticketDetails = createTestTicketDetails({
        run: createTestTicketDetailsRun({ outcome: null, stopReason: null }),
      })

      const text = formatTicketDetails(ticketDetails)

      expect(text).not.toContain('Verdict')
    })

    it('leaves the stop reason out of a run that is still open', () => {
      const ticketDetails = createTestTicketDetails({
        run: createTestTicketDetailsRun({ outcome: null, stopReason: null }),
      })

      const text = formatTicketDetails(ticketDetails)

      expect(text).not.toContain('Stop reason')
    })

    it('says a ticket that never ran has no run yet', () => {
      const { run: _, ...ticketDetails } = createTestTicketDetails()

      const text = formatTicketDetails(ticketDetails)

      expect(text).toEndWith('No run yet.')
    })

    it('says the newest run has nothing on record when it has no events to show', () => {
      const ticketDetails = createTestTicketDetails({
        run: createTestTicketDetailsRun({ events: [] }),
      })

      const text = formatTicketDetails(ticketDetails)

      expect(text).toEndWith('The run has no tool call and no judgment on record.')
    })

    it('leaves the duration out while the newest run has not stopped', () => {
      const ticketDetails = createTestTicketDetails({
        run: createTestTicketDetailsRun({ durationMs: undefined, events: [] }),
      })

      const text = formatTicketDetails(ticketDetails)

      expect(text).not.toContain('Duration')
    })
  })

  describe('formatStats', () => {
    it('prints a table with a row per stage and agent', () => {
      const rows = [
        createTestStatsRow({
          agent: 'coder',
          durationP50Ms: middleRunMs,
          durationP95Ms: slowRunMs,
          outcomeCounts: { [RunOutcome.Advanced]: 3, [RunOutcome.Reworked]: 1 },
          reworkRate,
          runCount,
          stageId: 'doing',
          stopReasonCounts: { [RunStopReason.EndTurn]: runCount },
        }),
        createTestStatsRow({ agent: 'tester', runCount, stageId: 'test' }),
      ]

      const text = formatStats({ rows, sinceMs: weekMs })

      expect(text).toMatchInlineSnapshot(`
        "Runs of the last 7d
          Stage  Agent   Runs  Open  Advanced  Reworked  Halted  Failed  Stranded  p50     p95  Rework rate
          doing  coder   4     0     3         1         0       0       0         1m 30s  5m   25%
          test   tester  4     0     1         0         0       0       0         -       -    -"
      `)
    })

    it('says the runs reach back without a limit when no window is given', () => {
      const [windowLine] = formatStats({ rows: [createTestStatsRow()] }).split(Separator.Newline)
      expect(windowLine).toBe('All runs')
    })

    it('says so when no run matches', () => {
      const text = formatStats({ rows: [], sinceMs: weekMs })
      expect(text).toBe(`Runs of the last 7d${Separator.Newline}No runs match.`)
    })

    it('rounds a rework rate to a whole percent', () => {
      const rows = [createTestStatsRow({ reworkRate: thirdRate })]

      const text = formatStats({ rows })

      expect(text).toContain('33%')
    })

    it('prints a rework rate of 0 as 0%, not as a dash', () => {
      const rows = [createTestStatsRow({ reworkRate: 0 })]

      const text = formatStats({ rows })

      expect(text).toContain('0%')
    })

    it('prints a dash for a rework rate and a duration that are absent', () => {
      const rows = [createTestStatsRow({ durationP50Ms: undefined, reworkRate: undefined })]

      const lastLine = formatStats({ rows }).split(Separator.Newline).at(-1) ?? ''
      const dashCount = lastLine.split(Separator.Dash).length - 1

      expect(dashCount).toBe(dashColumnCount)
    })

    it('prints one column for every outcome stats knows', () => {
      const [, headerLine] = formatStats({ rows: [createTestStatsRow()] }).split(Separator.Newline)

      expect(headerLine).toContain('Advanced  Reworked  Halted  Failed')
    })
  })

  describe('formatStatsRuns', () => {
    it('prints a table with a row per run', () => {
      const rows = [
        createTestStatsRunRow({
          agent: 'coder',
          attempt: 1,
          durationMs: runMs,
          outcome: RunOutcome.Reworked,
          stageId: 'doing',
          startedAt: runStartedAt,
          stopReason: RunStopReason.EndTurn,
          ticketExternalId: 'TASK-1',
        }),
        createTestStatsRunRow({
          agent: 'tester',
          attempt: 2,
          outcome: null,
          stageId: 'test',
          startedAt: runStartedAt,
          stopReason: null,
          ticketExternalId: 'TASK-2',
        }),
      ]

      const text = formatStatsRuns({ isTruncated: false, limit, rows, sinceMs: weekMs })

      expect(text).toMatchInlineSnapshot(`
        "Runs of the last 7d
          Started                   Ticket  Stage  Agent   Attempt  Outcome   Stop reason  Duration
          2026-12-03T09:30:00.000Z  TASK-1  doing  coder   1        reworked  end_turn     1m 30s
          2026-12-03T09:30:00.000Z  TASK-2  test   tester  2        open      -            -"
      `)
    })

    it('says that the list was cut', () => {
      const rows = [createTestStatsRunRow()]

      const text = formatStatsRuns({ isTruncated: true, limit, rows })
      const cutLine = text.split(Separator.Newline).at(-1)

      expect(cutLine).toBe('The list is cut at 2 runs. Raise --limit or narrow the filters.')
    })

    it('says so when no run matches', () => {
      const text = formatStatsRuns({ isTruncated: false, limit, rows: [], sinceMs: weekMs })

      expect(text).toMatchInlineSnapshot(`
        "Runs of the last 7d
        No runs match."
      `)
    })

    it('says the runs reach back without a limit when no window is given', () => {
      const [windowLine] = formatStatsRuns({
        isTruncated: false,
        limit,
        rows: [createTestStatsRunRow()],
      }).split(Separator.Newline)

      expect(windowLine).toBe('All runs')
    })

    it('prints no cut line when the list is whole', () => {
      const text = formatStatsRuns({
        isTruncated: false,
        limit,
        rows: [createTestStatsRunRow()],
        sinceMs: weekMs,
      })

      expect(text).not.toContain('cut')
    })
  })

  describe('formatStatsEvents', () => {
    it('prints a table with a row per event', () => {
      const rows = [
        createTestStatsEventRow({
          agent: 'coder',
          at: runStartedAt,
          kind: EventKind.ToolCall,
          stageId: 'doing',
          summary: 'Read file',
          ticketExternalId: 'TASK-1',
        }),
        createTestStatsEventRow({
          agent: 'coder',
          at: runStartedAt,
          kind: EventKind.ToolDenied,
          stageId: 'doing',
          summary: 'Bash',
          ticketExternalId: 'TASK-1',
        }),
      ]

      const text = formatStatsEvents({ isTruncated: false, limit, rows, sinceMs: weekMs })

      expect(text).toMatchInlineSnapshot(`
        "Events of the last 7d
          Time                      Ticket  Stage  Agent  Kind         Summary
          2026-12-03T09:30:00.000Z  TASK-1  doing  coder  tool_call    Read file
          2026-12-03T09:30:00.000Z  TASK-1  doing  coder  tool_denied  Bash"
      `)
    })

    it('says that the list was cut', () => {
      const rows = [createTestStatsEventRow()]

      const text = formatStatsEvents({ isTruncated: true, limit, rows })
      const cutLine = text.split(Separator.Newline).at(-1)

      expect(cutLine).toBe('The list is cut at 2 events. Raise --limit or narrow the filters.')
    })

    it('says so when no event matches', () => {
      const text = formatStatsEvents({ isTruncated: false, limit, rows: [], sinceMs: weekMs })

      expect(text).toMatchInlineSnapshot(`
        "Events of the last 7d
        No events match."
      `)
    })

    it('says the events reach back without a limit when no window is given', () => {
      const [windowLine] = formatStatsEvents({
        isTruncated: false,
        limit,
        rows: [createTestStatsEventRow()],
      }).split(Separator.Newline)

      expect(windowLine).toBe('All events')
    })
  })
})
