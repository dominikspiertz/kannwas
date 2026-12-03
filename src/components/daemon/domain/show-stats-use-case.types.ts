import type { Ticket } from '../../../db'
import type { RunFilter } from '../../run'
import type { ShowTicketInput } from './show-ticket-use-case.types'

export interface ShowStatsInput
  extends Omit<RunFilter, 'outcome' | 'startedFrom' | 'ticketId'>,
    Pick<ShowTicketInput, 'now' | 'projectDir'> {
  /**
   * How far back from `now` the window reaches, in ms: a run counts by its start, an event by the
   * time it happened. Absent when the window has no limit.
   */
  sinceMs?: number
  ticketExternalId?: Ticket['externalId']
}
