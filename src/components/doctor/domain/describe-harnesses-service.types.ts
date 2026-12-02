import type { AgentProviderId } from '../../agent'

/**
 * A harness an agent runs on, and the executable it lacks.
 */
export interface HarnessLookup {
  /**
   * The first executable the harness needs that is not on the PATH. Absent when none is missing.
   */
  missingExecutable?: string
  providerId: AgentProviderId
}
