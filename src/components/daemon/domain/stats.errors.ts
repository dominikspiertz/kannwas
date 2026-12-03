import type { Ticket } from '../../../db'
import { AppError } from '../../../shared/errors'
import { CommandQueueError } from './queue.errors'
import { QueueProblem } from './queue.types'

export class StatsError extends AppError {
  readonly ticketExternalId: Ticket['externalId']

  constructor(ticketExternalId: Ticket['externalId']) {
    // the same words as "kannwas run", "kannwas cancel" and "kannwas show" use for a ticket nobody knows
    super(
      'stats',
      CommandQueueError.describe({ problem: QueueProblem.UnknownTicket, ticketExternalId })
    )

    this.ticketExternalId = ticketExternalId
  }
}
