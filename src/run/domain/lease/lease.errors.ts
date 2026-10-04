import type { Lease } from '../../../db/sqlite'
import { AppError } from '../../../shared/errors'

export class LeaseHeldError extends AppError {
  readonly lease: Lease

  constructor(lease: Lease) {
    super('lease-held', `Ticket ${lease.ticketId} is already held by run ${lease.runId}`)
    this.lease = lease
  }
}
