import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { EventKind, RunOutcome, RunStopReason } from '../../../db'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTestEvent } from '../../event/data-access/event.fixtures'
import { createTestRun } from '../../run/data-access/run.fixtures'
import { summarizeEvents, summarizeRun } from './ticket-details-service'

const minute = 60_000

describe('ticket-details-service', () => {
  let now: number

  beforeEach(() => {
    now = freezeClock()
  })

  afterEach(() => {
    restoreClock()
  })

  describe('summarizeRun', () => {
    it('measures a closed run from its start to its close', () => {
      const run = createTestRun({ closedAt: now, startedAt: now - minute })

      const { durationMs } = summarizeRun(run, now + minute)

      expect(durationMs).toBe(minute)
    })

    it('measures an open run from its start to now', () => {
      const run = createTestRun({ closedAt: null, startedAt: now - minute })

      const { durationMs } = summarizeRun(run, now)

      expect(durationMs).toBe(minute)
    })

    it('keeps the first line of the error', () => {
      const run = createTestRun({
        error: 'The harness ended.\n  at run (acp.ts:1)',
        outcome: RunOutcome.Failed,
        stopReason: RunStopReason.Error,
      })

      const { firstErrorLine } = summarizeRun(run, now)

      expect(firstErrorLine).toBe('The harness ended.')
    })

    it('leaves the error out of a run that has none', () => {
      const runDetails = summarizeRun(createTestRun({ error: null }), now)
      expect(runDetails).not.toHaveProperty('firstErrorLine')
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
