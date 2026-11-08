import type { Lease, Store } from '../../../db'
import { RunOutcome, RunStopReason } from '../../../db'
import { findExpiredLeases, findLeases, findOpenRunsByTicketId } from '../data-access'
import { settleRun } from './settle-run-use-case'
import type { SweepLeasesInput } from './sweep-leases-use-case.types'

const strandLeases = (store: Store, leases: Lease[]) =>
  leases.flatMap(({ lastHeartbeat, ticketId }) =>
    findOpenRunsByTicketId(store, ticketId).map(run =>
      settleRun(store, run, {
        error: 'The lease of the run expired, so nobody was working on it.',
        outcome: RunOutcome.Failed,
        stoppedAt: lastHeartbeat,
        stopReason: RunStopReason.Stranded,
      })
    )
  )

/**
 * Closes the runs whose lease expired and that no current run of this process works on, as stranded,
 * and frees their tickets. Returns the runs it closed.
 */
export const sweepLeases = (store: Store, { now, runs }: SweepLeasesInput) =>
  strandLeases(
    store,
    findExpiredLeases(store, now).filter(({ ticketId }) => !runs.has(ticketId))
  )

/**
 * Closes the run of every lease as stranded. For the start of a daemon, which holds the lock of
 * the project: no run of another process can be alive, so a lease that is left belongs to a daemon
 * that is gone, expired or not.
 */
export const sweepAbandonedLeases = (store: Store) => strandLeases(store, findLeases(store))
