import type { Run, Store } from '../../../db'
import { updateTicketInStage } from '../../ticket'
import { closeRun, releaseLease, stopRun } from '../data-access'
import { classifyTicketStatus } from './run-service'
import type { SettleRunInput } from './settle-run-use-case.types'

/**
 * Stops and closes a run, frees its lease and sets the status its outcome leaves the ticket in.
 * These are one fact, so a failure between them leaves none of them.
 */
export const settleRun = (
  store: Store,
  { id, stageId, ticketId }: Pick<Run, 'id' | 'stageId' | 'ticketId'>,
  { error, outcome, stoppedAt, stopReason }: SettleRunInput
) =>
  store.transaction(() => {
    const now = Date.now()

    stopRun(store, id, { stoppedAt: stoppedAt ?? now, stopReason })

    // A ticket a person moved on meanwhile is in another stage; this run says nothing about it.
    updateTicketInStage(store, ticketId, stageId, {
      status: classifyTicketStatus({ outcome, stopReason }),
      updatedAt: now,
    })

    releaseLease(store, id)

    return closeRun(store, id, { closedAt: now, error, outcome })
  })
