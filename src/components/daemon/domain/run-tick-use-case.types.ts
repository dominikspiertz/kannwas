import type { Run } from '../../../db'
import type { ReconcileBoardInput, ReconcileBoardResult } from '../../board'
import type { AdoptConfigResult } from '../../definition'
import type { DispatchTicketsInput, DispatchTicketsResult } from './dispatch-tickets-use-case.types'

export interface RunTickInput
  extends Omit<ReconcileBoardInput, 'stages'>,
    Omit<DispatchTicketsInput, 'config' | 'definition'> {}

export interface RunTickResult {
  /**
   * What the config, the agent files and the system prompt of the project made: a new definition,
   * the one that was already current, or a refusal that leaves the current one in place.
   */
  adoption: AdoptConfigResult
  dispatch: DispatchTicketsResult
  reconciliation: ReconcileBoardResult
  /**
   * Runs whose lease expired with no run of this process behind it, now closed as stranded.
   */
  strandedRuns: Run[]
}
