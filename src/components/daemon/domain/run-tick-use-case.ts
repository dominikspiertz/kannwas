import type { Store } from '../../../db'
import { reconcileBoard } from '../../board'
import type { RunTickInput, RunTickResult } from './run-tick-use-case.types'

/**
 * One pass of the loop. The daemon calls it every second; a test calls it directly.
 */
export const runTick = async (store: Store, input: RunTickInput): Promise<RunTickResult> => {
  const reconciliationResult = await reconcileBoard(store, input)

  return { reconciliation: reconciliationResult }
}
