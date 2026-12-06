import type { ExecutableMissingHarness, Harness } from './harness.types'
import type { HarnessOptions } from './harness-schema.types'

export const ExecutableState = {
  CommandMissing: 'command-missing',
  DrivenExecutableMissing: 'driven-executable-missing',
  Found: 'found',
} as const

export type ExecutableState = (typeof ExecutableState)[keyof typeof ExecutableState]

export interface FindExecutablesInput {
  harness: Harness
  /**
   * The options of the harness in the config. Absent for a harness that takes none, or when the
   * config does not set them.
   */
  options?: HarnessOptions
  /**
   * The folder a binary with a slash is taken from.
   */
  projectDir: string
}

export interface FoundExecutables {
  /**
   * The absolute path of the executable the harness drives. Absent for a harness that drives none.
   */
  drivenExecutablePath?: string
  state: typeof ExecutableState.Found
}

export interface MissingCommand extends Pick<ExecutableMissingHarness, 'executable'> {
  state: typeof ExecutableState.CommandMissing
}

export interface MissingDrivenExecutable
  extends Pick<ExecutableMissingHarness, 'binary' | 'executable'> {
  state: typeof ExecutableState.DrivenExecutableMissing
}

export type FindExecutablesResult = FoundExecutables | MissingCommand | MissingDrivenExecutable
