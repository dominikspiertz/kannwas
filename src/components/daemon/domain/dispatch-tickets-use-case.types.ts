import type { Definition, Run, Ticket } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import type { Board } from '../../board'
import type { ResolvedConfig } from '../../definition'

/**
 * The runs that are working now, by the ticket each one works on. A run takes itself out when it
 * ends.
 */
export type CurrentRuns = Map<Ticket['id'], Promise<void>>

export interface DispatchTicketsInput {
  /**
   * Where the judgment of a run is written.
   */
  board: Board
  config: ResolvedConfig
  definition: Definition
  currentRuns: CurrentRuns
  /**
   * Called with the run of a ticket that ended, whatever its outcome.
   */
  onRunClosed: (run: Run) => void
  /**
   * Called with the error of a run that could not start or ended in a throw. The run row, when one
   * was written, is closed as failed.
   */
  onRunError: (error: Error, ticket: Ticket) => void
  pid: number
  projectDir: FilePath
  /**
   * Stops every run that starts. The daemon aborts it when it stops.
   */
  signal: AbortSignal
}

export interface DispatchTicketsResult {
  /**
   * Tickets that were stalled by this pass: their last two runs failed the same way.
   */
  stalledTickets: Ticket[]
  /**
   * Tickets whose run started in this pass. The run goes on after the pass returns.
   */
  startedTickets: Ticket[]
}
