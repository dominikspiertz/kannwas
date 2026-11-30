import type { Lease, Ticket } from '../../../db'
import type { findLatestRunPairByTicketIdAndStageId } from '../../run'

export const DispatchState = {
  Held: 'held',
  Leased: 'leased',
  Ready: 'ready',
  Stalled: 'stalled',
  Stalling: 'stalling',
} as const

export type DispatchState = (typeof DispatchState)[keyof typeof DispatchState]

export interface JudgeDispatchInput {
  /**
   * The last two runs of the ticket in its stage, newest first.
   */
  latestRuns: ReturnType<typeof findLatestRunPairByTicketIdAndStageId>
  lease?: Lease
  /**
   * Failed runs in a row that stall a ticket whatever their kinds.
   */
  maxFailures: number
  ticket: Pick<Ticket, 'failureCount' | 'status'>
}
