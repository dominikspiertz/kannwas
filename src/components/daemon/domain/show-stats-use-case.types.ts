import type { Ticket } from '../../../db'
import type { RunFilter } from '../../run'
import type { ShowTicketInput } from './show-ticket-use-case.types'

export interface ShowStatsInput
  extends Omit<RunFilter, 'startedFrom' | 'ticketId'>,
    Pick<ShowTicketInput, 'now' | 'projectDir'> {
  /**
   * How far back from `now` a run may have started, in ms. Absent when the runs reach back without
   * a limit.
   */
  sinceMs?: number
  ticketExternalId?: Ticket['externalId']
}
