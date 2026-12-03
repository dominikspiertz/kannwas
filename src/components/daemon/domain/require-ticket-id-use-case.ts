import type { Store, Ticket } from '../../../db'
import { findTicketByExternalId } from '../../ticket'
import { StatsError } from './stats.errors'

/**
 * The id the store gives a ticket that has the id it has on the board. A ticket the store does not
 * know is refused.
 */
export const requireTicketId = (store: Store, ticketExternalId: Ticket['externalId']) => {
  const ticket = findTicketByExternalId(store, ticketExternalId)

  if (!ticket) {
    throw new StatsError(ticketExternalId)
  }

  return ticket.id
}
