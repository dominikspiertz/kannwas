import type { Event, Run, Ticket } from '../../../db'
import type { DispatchState } from './dispatch-service.types'

/**
 * One event of a run as a person reads it: the raw payload stays in the store, the details carry a
 * line that says what happened.
 */
export interface TicketDetailsEvent extends Pick<Event, 'at' | 'kind'> {
  summary: string
}

export interface TicketDetailsRun
  extends Pick<
    Run,
    'agent' | 'attempt' | 'id' | 'outcome' | 'stageId' | 'startedAt' | 'stopReason'
  > {
  /**
   * From the start to the close, or to now while the run is open.
   */
  durationMs: number
  /**
   * The tool calls, the refused tools and the judgment, oldest first.
   */
  events: TicketDetailsEvent[]
  firstErrorLine?: string
}

/**
 * What happened to one ticket and why it stands where it is. The text view and the JSON view both
 * render this object.
 */
export interface TicketDetails
  extends Pick<Ticket, 'externalId' | 'failureCount' | 'reworkCount' | 'stageId' | 'status'> {
  dispatchState: DispatchState
  run?: TicketDetailsRun
  condition: string
}
