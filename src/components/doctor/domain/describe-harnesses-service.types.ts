import type { HarnessId } from '../../harness'

/**
 * A harness the config lists, and the executable it lacks.
 */
export interface HarnessLookup {
  /**
   * The first executable the harness needs that is not on the PATH. Absent when none is missing.
   */
  missingExecutable?: string
  harnessId: HarnessId
}
