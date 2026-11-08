import { describe, expect, it } from 'bun:test'
import { RunOutcome, RunStopReason, TicketStatus } from '../../../db'
import { createTestLease } from '../../run/data-access/lease.fixtures'
import { createTestRun } from '../../run/data-access/run.fixtures'
import { createRunPrompt, judgeDispatch } from './dispatch-service'
import { DispatchState } from './dispatch-service.types'

const failedRun = (error?: string) => {
  const run = createTestRun({ outcome: RunOutcome.Failed, stopReason: RunStopReason.Error })

  return error ? { ...run, error } : run
}

describe('dispatch-service', () => {
  describe('judgeDispatch', () => {
    it('is ready for a ticket nobody holds', () => {
      const dispatchState = judgeDispatch({
        latestRuns: [],
        ticket: { status: TicketStatus.None },
      })

      expect(dispatchState).toBe(DispatchState.Ready)
    })

    it('is leased when a run holds the ticket, whatever its status says', () => {
      const dispatchState = judgeDispatch({
        latestRuns: [],
        lease: createTestLease(),
        ticket: { status: TicketStatus.None },
      })

      expect(dispatchState).toBe(DispatchState.Leased)
    })

    it.each([
      ['waiting for a person', TicketStatus.AwaitingHuman],
      ['blocked by something outside', TicketStatus.BlockedExternal],
      ['handed off', TicketStatus.HandedOff],
    ])('is held for a ticket %s', (_, status) => {
      const dispatchState = judgeDispatch({ latestRuns: [], ticket: { status } })
      expect(dispatchState).toBe(DispatchState.Held)
    })

    it('is stalled for a ticket that was stalled', () => {
      const dispatchState = judgeDispatch({
        latestRuns: [],
        ticket: { status: TicketStatus.Stalled },
      })

      expect(dispatchState).toBe(DispatchState.Stalled)
    })

    it('is ready again after one failure', () => {
      const dispatchState = judgeDispatch({
        latestRuns: [failedRun('The model was not found.')],
        ticket: { status: TicketStatus.Errored },
      })

      expect(dispatchState).toBe(DispatchState.Ready)
    })

    it('is stalling when the last two runs failed the same way', () => {
      const dispatchState = judgeDispatch({
        latestRuns: [failedRun('The model was not found.'), failedRun('The model was not found.')],
        ticket: { status: TicketStatus.Errored },
      })

      expect(dispatchState).toBe(DispatchState.Stalling)
    })

    it('is ready when the last two runs failed in different ways', () => {
      const dispatchState = judgeDispatch({
        latestRuns: [failedRun('The model was not found.'), failedRun('The harness crashed.')],
        ticket: { status: TicketStatus.Errored },
      })

      expect(dispatchState).toBe(DispatchState.Ready)
    })

    it('is ready when a run that ended well came between two failures', () => {
      const dispatchState = judgeDispatch({
        latestRuns: [
          failedRun('The model was not found.'),
          createTestRun({ outcome: RunOutcome.Halted }),
        ],
        ticket: { status: TicketStatus.Errored },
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
