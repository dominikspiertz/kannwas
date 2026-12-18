import type { Event, Run, Ticket } from '../../../db'
import type { VerdictKind } from '../../run'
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
   * The agent time, from the start to the stop. Absent while the run has not stopped.
   */
  durationMs?: number
  /**
   * The tool calls, the refused tools and the judgment, oldest first.
   */
  events: TicketDetailsEvent[]
  firstErrorLine?: string
  /**
   * Absent while the run is open, or when it left no valid verdict.
   */
  verdict?: VerdictKind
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
