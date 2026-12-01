import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { EventKind, RunOutcome, RunStopReason, TicketStatus } from '../../../db'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { DispatchState } from './dispatch-service.types'
import { formatTicketDetails } from './format-ticket-details-service'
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

describe('format-ticket-details-service', () => {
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

    it('says the newest run called no tool when it has no events to show', () => {
      const ticketDetails = createTestTicketDetails({
        run: createTestTicketDetailsRun({ events: [] }),
      })

      const text = formatTicketDetails(ticketDetails)

      expect(text).toEndWith('The run called no tool and has no judgment.')
    })
  })
})
