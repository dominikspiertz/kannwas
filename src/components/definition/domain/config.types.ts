import type { ResolvedConfig } from './config-schema.types'

export const ConfigState = {
  Ambiguous: 'ambiguous',
  Empty: 'empty',
  Future: 'future',
  Invalid: 'invalid',
  Loaded: 'loaded',
  Missing: 'missing',
  Unreadable: 'unreadable',
} as const

export type ConfigState = (typeof ConfigState)[keyof typeof ConfigState]

export interface ConfigIssue {
  path: string
  message: string
}

export interface ValidConfig {
  state: typeof ConfigState.Loaded
  config: ResolvedConfig
}

export interface EmptyConfig {
  state: typeof ConfigState.Empty
}

export interface FutureConfig {
  state: typeof ConfigState.Future
  version: number
}

export interface InvalidConfig {
  state: typeof ConfigState.Invalid
  issues: ConfigIssue[]
  /**
   * The file the config was read from. Absent for a config text that was not read from a file.
   */
  path?: string
}

export type ParseConfigResult = ValidConfig | EmptyConfig | FutureConfig | InvalidConfig

export interface AmbiguousConfig {
  state: typeof ConfigState.Ambiguous
  paths: string[]
}

export interface UnreadableConfig {
  state: typeof ConfigState.Unreadable
  path: string
  message: string
}

export interface MissingConfig {
  state: typeof ConfigState.Missing
}

export type InspectConfigResult =
  | ParseConfigResult
  | AmbiguousConfig
  | UnreadableConfig
  | MissingConfig

export type UnusableConfig = Exclude<InspectConfigResult, ValidConfig>
