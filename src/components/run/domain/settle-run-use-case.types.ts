import type { Run, Ticket } from '../../../db'

export interface SettleRunInput
  extends Pick<Run, 'outcome' | 'stopReason'>,
    Partial<Pick<Ticket, 'reworkCount'>> {
  error?: string
  /**
   * The stage the ticket goes to. Absent when it stays where it is.
   */
  nextStageId?: Ticket['stageId']
  /**
   * When the session stopped, if that was before the run is closed. It defaults to now.
   */
  stoppedAt?: number
  /**
   * The status the ticket is left in. It defaults to the one the outcome and stop reason give.
   */
  ticketStatus?: Ticket['status']
}

export interface CountFailuresInput
  extends Pick<SettleRunInput, 'outcome' | 'stopReason'>,
    Pick<Ticket, 'failureCount'> {}
