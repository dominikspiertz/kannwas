import { describe, expect, it } from 'bun:test'
import { RunOutcome, RunStopReason, TicketStatus } from '../../../db'
import { BoardProblem, BoardUnavailableError } from '../../board'
import { HarnessId, HarnessProblem, HarnessUnavailableError } from '../../harness'
import { createTestRun } from '../data-access/run.fixtures'
import { RunStartError } from './run.errors'
import { RunStartProblem } from './run.types'
import {
  classifyRunFailure,
  classifyRunStopReason,
  classifyTicketStatus,
  createFailureKey,
  isSameFailure,
} from './run-service'

describe('run-service', () => {
  describe('classifyRunStopReason', () => {
    it.each([
      ['a turn that ended', 'end_turn', RunStopReason.EndTurn],
      ['a turn the agent refused', 'refusal', RunStopReason.Refusal],
      ['a turn that ran out of tokens', 'max_tokens', RunStopReason.MaxTurns],
      ['a turn that ran out of requests', 'max_turn_requests', RunStopReason.MaxTurns],
    ] as const)('classifies %s', (_description, agentStopReason, runStopReason) => {
      const classified = classifyRunStopReason({
        agentStopReason,
        isStopRequested: false,
        wasToolDenied: false,
      })

      expect(classified).toBe(runStopReason)
    })

    it('calls a cancel the caller asked for cancelled', () => {
      const classified = classifyRunStopReason({
        agentStopReason: 'cancelled',
        isStopRequested: true,
        wasToolDenied: false,
      })

      expect(classified).toBe(RunStopReason.Cancelled)
    })

    it('calls a cancel the caller asked for cancelled even when a tool was refused', () => {
      const classified = classifyRunStopReason({
        agentStopReason: 'cancelled',
        isStopRequested: true,
        wasToolDenied: true,
      })

      expect(classified).toBe(RunStopReason.Cancelled)
    })

    it('calls a cancel after a refused tool tool_denied', () => {
      const classified = classifyRunStopReason({
        agentStopReason: 'cancelled',
        isStopRequested: false,
        wasToolDenied: true,
      })

      expect(classified).toBe(RunStopReason.ToolDenied)
    })

    it('gives a cancel nobody asked for and no refused tool explains no stop reason', () => {
      const classified = classifyRunStopReason({
        agentStopReason: 'cancelled',
        isStopRequested: false,
        wasToolDenied: false,
      })

      expect(classified).toBeUndefined()
    })
  })

  describe('classifyTicketStatus', () => {
    it.each([
      ['a run that failed', RunOutcome.Failed, RunStopReason.Error, TicketStatus.Errored],
      ['a run that was stranded', RunOutcome.Failed, RunStopReason.Stranded, TicketStatus.Errored],
      ['a run the daemon cancelled', RunOutcome.Halted, RunStopReason.Cancelled, TicketStatus.None],
      [
        'a run that asked for a tool it was not granted',
        RunOutcome.Halted,
        RunStopReason.ToolDenied,
        TicketStatus.AwaitingHuman,
      ],
      [
        'a run that ended without a verdict',
        RunOutcome.Halted,
        RunStopReason.EndTurn,
        TicketStatus.AwaitingHuman,
      ],
      [
        'a run that hit the cap on turns',
        RunOutcome.Halted,
        RunStopReason.MaxTurns,
        TicketStatus.AwaitingHuman,
      ],
    ])('leaves the ticket of %s in the right status', (_, outcome, stopReason, status) => {
      const classified = classifyTicketStatus({ outcome, stopReason })
      expect(classified).toBe(status)
    })
  })

  describe('createFailureKey', () => {
    it.each([
      ['a plain message', 'The model was not found.', 'error: the model was not found.'],
      ['a path', 'Cannot read /tmp/a1/file.ts', 'error: cannot read #'],
      ['a number', 'Timed out after 30 s', 'error: timed out after # s'],
      [
        'a uuid',
        'Session 0b3f6c2e-1d4a-4f6b-8c9d-1e2f3a4b5c6d is gone',
        'error: session # is gone',
      ],
      [
        'only the first line',
        'The harness crashed.\nat stack line 12',
        'error: the harness crashed.',
      ],
      ['no message', null, 'error: '],
    ])('masks what varies in %s', (_, error, key) => {
      const failureKey = createFailureKey(createTestRun({ error, stopReason: RunStopReason.Error }))
      expect(failureKey).toBe(key)
    })

    it('keeps the stop reason in the key', () => {
      const failureKey = createFailureKey(
        createTestRun({ error: 'gone', stopReason: RunStopReason.Stranded })
      )

      expect(failureKey).toBe('stranded: gone')
    })
  })

  describe('isSameFailure', () => {
    it('is true for plain errors that differ only in paths, ids and numbers', () => {
      const run = createTestRun({
        error: 'Cannot read /tmp/a1 after 30 s',
        stopReason: RunStopReason.Error,
      })
      const otherRun = createTestRun({
        error: 'cannot read /var/b2 after 45 s',
        stopReason: RunStopReason.Error,
      })

      const isSame = isSameFailure(run, otherRun)

      expect(isSame).toBe(true)
    })

    it('is false for plain errors of another text', () => {
      const run = createTestRun({
        error: 'The model was not found.',
        stopReason: RunStopReason.Error,
      })
      const otherRun = createTestRun({
        error: 'The harness crashed.',
        stopReason: RunStopReason.Error,
      })

      const isSame = isSameFailure(run, otherRun)

      expect(isSame).toBe(false)
    })

    it('is true for the same named stop reason, whatever the text', () => {
      const run = createTestRun({ error: 'Run 1 lost it.', stopReason: RunStopReason.LeaseLost })
      const otherRun = createTestRun({
        error: 'Run 2 lost it, later.',
        stopReason: RunStopReason.LeaseLost,
      })

      const isSame = isSameFailure(run, otherRun)

      expect(isSame).toBe(true)
    })

    it('is false for another stop reason with the same text', () => {
      const run = createTestRun({ error: 'gone', stopReason: RunStopReason.Interrupted })
      const otherRun = createTestRun({ error: 'gone', stopReason: RunStopReason.LeaseLost })

      const isSame = isSameFailure(run, otherRun)

      expect(isSame).toBe(false)
    })
  })

  describe('classifyRunFailure', () => {
    it.each([
      [
        'an agent that did not start',
        new HarnessUnavailableError({
          configId: 'model',
          harnessId: HarnessId.Opencode,
          offered: [],
          problem: HarnessProblem.OptionUnavailable,
          value: 'v',
        }),
        RunStopReason.AgentUnavailable,
      ],
      [
        'a board that cannot be written',
        new BoardUnavailableError({
          problem: BoardProblem.ToolMissing,
          tool: { executable: 'backlog', minimumVersion: '1.0.0' },
        }),
        RunStopReason.BoardUnavailable,
      ],
      [
        'a run the agent did not finish',
        new RunStartError({ problem: RunStartProblem.Interrupted, runId: 'r' }),
        RunStopReason.Interrupted,
      ],
      [
        'a run that lost its lease',
        new RunStartError({ problem: RunStartProblem.LeaseLost, runId: 'r' }),
        RunStopReason.LeaseLost,
      ],
      ['an error nobody named', new Error('-32000 Authentication required'), RunStopReason.Error],
    ])('names %s', (_description, error, failureKind) => {
      const stopReason = classifyRunFailure(error)
      expect(stopReason).toBe(failureKind)
    })
  })
})
