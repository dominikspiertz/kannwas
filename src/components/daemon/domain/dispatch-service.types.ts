import type { Lease, Run, Ticket } from '../../../db'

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
   * The latest runs of the ticket in its stage, newest first. Two are enough to tell a repeated
   * failure.
   */
  latestRuns: Run[]
  lease?: Lease
  ticket: Pick<Ticket, 'status'>
}
