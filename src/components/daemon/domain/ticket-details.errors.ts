import type { Ticket } from '../../../db'
import { AppError } from '../../../shared/errors'
import { CommandQueueError } from './queue.errors'
import { QueueProblem } from './queue.types'

export class TicketDetailsError extends AppError {
  readonly ticketExternalId: Ticket['externalId']

  constructor(ticketExternalId: Ticket['externalId']) {
    // the same words as "kannwas run" and "kannwas cancel" use for a ticket nobody knows
    super(
      'ticket-details',
      CommandQueueError.describe({ problem: QueueProblem.UnknownTicket, ticketExternalId })
    )

    this.ticketExternalId = ticketExternalId
  }
}
