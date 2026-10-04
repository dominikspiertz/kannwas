import type { claimLease, renewLease } from '../../data-access'

type ClaimLeasePayload = Parameters<typeof claimLease>[1]

interface LeaseTiming {
  now: number
  ttl: number
}

export interface AcquireLeaseInput
  extends Omit<ClaimLeasePayload, 'acquiredAt' | 'expiresAt' | 'lastHeartbeat'>,
    LeaseTiming {}

export interface RefreshLeaseInput extends LeaseTiming {
  runId: Parameters<typeof renewLease>[1]
}
