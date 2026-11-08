import type { Run } from '../../../db'

export interface SettleRunInput extends Pick<Run, 'outcome' | 'stopReason'> {
  error?: string
  /**
   * When the session stopped, if that was before the run is closed. It defaults to now.
   */
  stoppedAt?: number
}
