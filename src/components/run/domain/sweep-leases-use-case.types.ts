import type { Ticket } from '../../../db'

export interface SweepLeasesInput {
  /**
   * The runs that work in this process, by their ticket. Their lease may be expired, but the run is
   * still there to end on its own, so the sweep leaves them alone.
   */
  runs: ReadonlyMap<Ticket['id'], unknown>
  now: number
}
