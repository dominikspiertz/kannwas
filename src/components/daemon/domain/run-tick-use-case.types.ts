import type { Run } from '../../../db'
import type { ReconcileBoardInput, ReconcileBoardResult } from '../../board'
import type { AdoptConfigResult } from '../../definition'
import type { DispatchTicketsInput, DispatchTicketsResult } from './dispatch-tickets-use-case.types'
import type { ExecuteCommandsResult } from './execute-commands-use-case.types'

export interface RunTickInput
  extends Omit<ReconcileBoardInput, 'stages'>,
    Omit<DispatchTicketsInput, 'config' | 'definition'> {
  /**
   * Called with what the config, the agent files and the system prompt of the project made, before
   * any later step of the tick can fail: a new definition, the one that was already current, or a
   * refusal that leaves the current one in place.
   */
  onAdoption: (adoption: AdoptConfigResult) => void
}

export interface RunTickResult {
  /**
   * The commands a person gave since the tick before, and what became of each.
   */
  executeCommandsResult: ExecuteCommandsResult
  dispatch: DispatchTicketsResult
  reconciliation: ReconcileBoardResult
  /**
   * Runs whose lease expired with no run of this process behind it, now closed as stranded.
   */
  strandedRuns: Run[]
}
