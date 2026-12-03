import type { Event, Run, Ticket } from '../../../db/sqlite'

/**
 * What narrows the events a query returns: each member given keeps only the events that match it.
 * The run members name the run an event belongs to.
 */
export interface EventFilter
  extends Partial<Pick<Event, 'runId'>>,
    Partial<Pick<Run, 'agent' | 'definitionHash' | 'stageId'>> {
  /**
   * The earliest time of an event to keep, in ms.
   */
  happenedFrom?: number
  /**
   * The kinds to keep; every kind when absent.
   */
  kinds?: Event['kind'][]
  ticketId?: Ticket['id']
}

/**
 * An event as a list shows it: what happened, and the stage, the agent and the ticket of the run
 * it happened in, the ticket named as the board names it.
 */
export interface EventListing
  extends Pick<Event, 'at' | 'kind' | 'payload' | 'runId'>,
    Pick<Run, 'agent' | 'stageId'> {
  ticketExternalId: Ticket['externalId']
}
