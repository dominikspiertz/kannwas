import type { Run, Store } from '../../../db'
import { updateTicketInStage } from '../../ticket'
import { closeRun, releaseLease, stopRun } from '../data-access'
import { classifyTicketStatus } from './run-service'
import type { SettleRunInput } from './settle-run-use-case.types'

/**
 * Stops and closes a run, frees its lease and sets the status its outcome leaves the ticket in,
 * with the stage and the rework count a verdict gave it. These are one fact, so a failure between
 * them leaves none of them. A field left out is not written: the store keeps what it has.
 */
export const settleRun = (
  store: Store,
  { id, stageId, ticketId }: Pick<Run, 'id' | 'stageId' | 'ticketId'>,
  { error, nextStageId, outcome, reworkCount, stoppedAt, stopReason, ticketStatus }: SettleRunInput
) =>
  store.transaction(() => {
    const now = Date.now()

    stopRun(store, id, { stoppedAt: stoppedAt ?? now, stopReason })

    // A ticket a person moved on meanwhile is in another stage; this run says nothing about it.
    updateTicketInStage(store, ticketId, stageId, {
      reworkCount,
      stageId: nextStageId,
      status: ticketStatus ?? classifyTicketStatus({ outcome, stopReason }),
      updatedAt: now,
    })

    releaseLease(store, id)

    return closeRun(store, id, { closedAt: now, error, outcome })
  })
