import type { BunSQLiteDatabase } from 'drizzle-orm/bun-sqlite'
import { claimLease, findLeaseByTicketId, renewLease } from '../data-access'
import { LeaseHeldError } from './lease.errors'
import type { AcquireLeaseInput, RefreshLeaseInput } from './lease-service.types'

export const acquireLease = (db: BunSQLiteDatabase, { now, ttl, ...lease }: AcquireLeaseInput) => {
  const heldLease = findLeaseByTicketId(db, lease.ticketId)

  if (heldLease) {
    throw new LeaseHeldError(heldLease)
  }

  return claimLease(db, { ...lease, acquiredAt: now, expiresAt: now + ttl, lastHeartbeat: now })
}

export const refreshLease = (db: BunSQLiteDatabase, { now, runId, ttl }: RefreshLeaseInput) =>
  renewLease(db, runId, { expiresAt: now + ttl, lastHeartbeat: now })
