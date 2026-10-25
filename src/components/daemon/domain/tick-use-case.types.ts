import type { ReconcileBoardInput, ReconcileBoardResult } from '../../board'

export type TickInput = ReconcileBoardInput

export interface TickResult {
  reconciliation: ReconcileBoardResult
}
