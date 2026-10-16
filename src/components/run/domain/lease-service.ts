import type { Store } from '../../../db'
import { claimLease, findLeaseByTicketId, renewLease } from '../data-access'
import { LeaseHeldError } from './lease.errors'
import type { AcquireLeaseInput, RefreshLeaseInput } from './lease-service.types'

export const acquireLease = (store: Store, { now, ttl, ...lease }: AcquireLeaseInput) => {
  const heldLease = findLeaseByTicketId(store, lease.ticketId)

  if (heldLease) {
    throw new LeaseHeldError(heldLease)
  }

  return claimLease(store, { ...lease, acquiredAt: now, expiresAt: now + ttl, lastHeartbeat: now })
}

export const refreshLease = (store: Store, { now, runId, ttl }: RefreshLeaseInput) =>
  renewLease(store, runId, { expiresAt: now + ttl, lastHeartbeat: now })
