import { describe, expect, it } from 'bun:test'
import { RunOutcome, RunStopReason, TicketStatus } from '../../../db'
import { createTestLease } from '../../run/data-access/lease.fixtures'
import { createTestRun } from '../../run/data-access/run.fixtures'
import { createRunPrompt, judgeDispatch } from './dispatch-service'
import { DispatchState } from './dispatch-service.types'

const maxFailures = 3
const noFailures = 0
const oneFailure = 1
const twoFailures = 2

const failedRun = (stopReason: RunStopReason, error?: string) =>
  createTestRun({ error: error ?? null, outcome: RunOutcome.Failed, stopReason })

describe('dispatch-service', () => {
  describe('judgeDispatch', () => {
    it('is ready for a ticket nobody holds', () => {
      const dispatchState = judgeDispatch({
        latestRuns: [],
        maxFailures,
        ticket: { failureCount: noFailures, status: TicketStatus.None },
      })

      expect(dispatchState).toBe(DispatchState.Ready)
    })

    it('is leased when a run holds the ticket, whatever its status says', () => {
      const dispatchState = judgeDispatch({
        latestRuns: [],
        lease: createTestLease(),
        maxFailures,
        ticket: { failureCount: noFailures, status: TicketStatus.None },
      })

      expect(dispatchState).toBe(DispatchState.Leased)
    })

    it.each([
      ['waiting for a person', TicketStatus.AwaitingHuman],
      ['blocked by something outside', TicketStatus.BlockedExternal],
      ['handed off', TicketStatus.HandedOff],
    ])('is held for a ticket %s', (_, status) => {
      const dispatchState = judgeDispatch({
        latestRuns: [],
        maxFailures,
        ticket: { failureCount: noFailures, status },
      })

      expect(dispatchState).toBe(DispatchState.Held)
    })

    it('is stalled for a ticket that was stalled', () => {
      const dispatchState = judgeDispatch({
        latestRuns: [],
        maxFailures,
        ticket: { failureCount: noFailures, status: TicketStatus.Stalled },
      })

      expect(dispatchState).toBe(DispatchState.Stalled)
    })

    it('is ready again after one failure', () => {
      const dispatchState = judgeDispatch({
        latestRuns: [failedRun(RunStopReason.Interrupted)],
        maxFailures,
        ticket: { failureCount: oneFailure, status: TicketStatus.Errored },
      })

      expect(dispatchState).toBe(DispatchState.Ready)
    })

    it('is stalling when the last two runs failed with the same stop reason', () => {
      const dispatchState = judgeDispatch({
        latestRuns: [failedRun(RunStopReason.Interrupted), failedRun(RunStopReason.Interrupted)],
        maxFailures,
        ticket: { failureCount: twoFailures, status: TicketStatus.Errored },
      })

      expect(dispatchState).toBe(DispatchState.Stalling)
    })

    it('is ready when the last two runs failed with different stop reasons', () => {
      const dispatchState = judgeDispatch({
        latestRuns: [failedRun(RunStopReason.Interrupted), failedRun(RunStopReason.LeaseLost)],
        maxFailures,
        ticket: { failureCount: twoFailures, status: TicketStatus.Errored },
      })

      expect(dispatchState).toBe(DispatchState.Ready)
    })

    it('is stalling when two harness errors have the same text', () => {
      const dispatchState = judgeDispatch({
        latestRuns: [
          failedRun(RunStopReason.Error, 'Run 7 failed in /tmp/a.'),
          failedRun(RunStopReason.Error, 'Run 9 failed in /tmp/b.'),
        ],
        maxFailures,
        ticket: { failureCount: twoFailures, status: TicketStatus.Errored },
      })

      expect(dispatchState).toBe(DispatchState.Stalling)
    })

    it('is ready when two harness errors have different texts', () => {
      const dispatchState = judgeDispatch({
        latestRuns: [
          failedRun(RunStopReason.Error, 'The model was not found.'),
          failedRun(RunStopReason.Error, 'The harness crashed.'),
        ],
        maxFailures,
        ticket: { failureCount: twoFailures, status: TicketStatus.Errored },
      })

      expect(dispatchState).toBe(DispatchState.Ready)
    })

    it('is ready when only one failure came after a person freed the ticket', () => {
      const dispatchState = judgeDispatch({
        latestRuns: [failedRun(RunStopReason.Interrupted), failedRun(RunStopReason.Interrupted)],
        maxFailures,
        ticket: { failureCount: oneFailure, status: TicketStatus.Errored },
      })

      expect(dispatchState).toBe(DispatchState.Ready)
    })

    it('is stalling at the cap, whatever the stop reasons', () => {
      const dispatchState = judgeDispatch({
        latestRuns: [failedRun(RunStopReason.Interrupted), failedRun(RunStopReason.LeaseLost)],
        maxFailures,
        ticket: { failureCount: maxFailures, status: TicketStatus.Errored },
      })

      expect(dispatchState).toBe(DispatchState.Stalling)
    })

    it('is stalling after one failure when the cap is one', () => {
      const dispatchState = judgeDispatch({
        latestRuns: [failedRun(RunStopReason.Interrupted)],
        maxFailures: oneFailure,
        ticket: { failureCount: oneFailure, status: TicketStatus.Errored },
      })

      expect(dispatchState).toBe(DispatchState.Stalling)
    })

    it('is ready when a run that ended well came between two failures', () => {
      const dispatchState = judgeDispatch({
        latestRuns: [
          failedRun(RunStopReason.Interrupted),
          createTestRun({ outcome: RunOutcome.Halted }),
        ],
        maxFailures,
        ticket: { failureCount: oneFailure, status: TicketStatus.Errored },
      })

      expect(dispatchState).toBe(DispatchState.Ready)
    })
  })

  describe('createRunPrompt', () => {
    it('names the ticket and its stage', () => {
      const prompt = createRunPrompt({ externalId: 'TASK-7', stageId: 'doing' })
      expect(prompt).toBe('Work on ticket TASK-7, which stands in the stage "doing".')
    })
  })
})
