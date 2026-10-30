import type { Store } from '../../../db'
import { reconcileBoard } from '../../board'
import type { TickInput, TickResult } from './tick-use-case.types'

/**
 * One pass of the loop. The daemon calls it every second; a test calls it directly.
 */
export const tick = async (store: Store, input: TickInput): Promise<TickResult> => {
  const reconciliationResult = await reconcileBoard(store, input)

  return { reconciliation: reconciliationResult }
}
