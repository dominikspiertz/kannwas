import type { Run, Store } from '../../../db'
import { RunOutcome, RunStopReason } from '../../../db'
import { findTicketById, updateTicketInStage } from '../../ticket'
import { closeRun, releaseLease, stopRun } from '../data-access'
import { classifyTicketStatus } from './run-service'
import type { CountFailuresInput, SettleRunInput } from './settle-run-use-case.types'

// A run that was cancelled says nothing about the ticket, so a restart of the daemon does not end
// the failures in a row.
const countFailures = ({ failureCount, outcome, stopReason }: CountFailuresInput) => {
  if (outcome === RunOutcome.Failed) {
    return failureCount + 1
  }

  return stopReason === RunStopReason.Cancelled ? failureCount : 0
}

/**
 * Stops and closes a run, frees its lease and sets the status its outcome leaves the ticket in,
 * with the stage and the rework count a verdict gave it. A failed run adds one to the failures of
 * the ticket in a row, any other outcome but a cancel ends the row. These are one fact, so a failure between
 * them leaves none of them. A field left out is not written: the store keeps what it has.
 */
export const settleRun = (
  store: Store,
  { id, stageId, ticketId }: Pick<Run, 'id' | 'stageId' | 'ticketId'>,
  { error, nextStageId, outcome, reworkCount, stoppedAt, stopReason, ticketStatus }: SettleRunInput
) =>
  store.transaction(() => {
    const now = Date.now()

    const failureCount = findTicketById(store, ticketId)?.failureCount ?? 0

    stopRun(store, id, { stoppedAt: stoppedAt ?? now, stopReason })

    // A ticket a person moved on meanwhile is in another stage; this run says nothing about it.
    updateTicketInStage(store, ticketId, stageId, {
      failureCount: countFailures({ failureCount, outcome, stopReason }),
      reworkCount,
      stageId: nextStageId,
      status: ticketStatus ?? classifyTicketStatus({ outcome, stopReason }),
      updatedAt: now,
    })

    releaseLease(store, id)

    return closeRun(store, id, { closedAt: now, error, outcome })
  })
