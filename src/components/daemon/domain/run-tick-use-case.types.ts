import type { ReconcileBoardInput, ReconcileBoardResult } from '../../board'

export type RunTickInput = ReconcileBoardInput

export interface RunTickResult {
  reconciliation: ReconcileBoardResult
}
