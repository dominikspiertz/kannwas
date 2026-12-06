import type { HarnessEnvOptions } from './harness-schema.types'

export interface CreateHarnessEnvInput {
  /**
   * The variables the registry entry of the harness sets, such as its grants. Absent for a harness
   * that sets none.
   */
  harnessEnv?: Record<string, string>
  /**
   * The options of the harness in the config, of which forwardEnv and env shape the environment.
   * Absent when the config sets none.
   */
  options?: HarnessEnvOptions
}
