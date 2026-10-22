import type { FoundBoardSource } from './board.types'

export const BacklogMdConfigState = {
  Invalid: 'invalid',
  Loaded: 'loaded',
} as const

export type BacklogMdConfigState = (typeof BacklogMdConfigState)[keyof typeof BacklogMdConfigState]

export interface LoadedBacklogMdConfig extends Pick<FoundBoardSource, 'statuses'> {
  state: typeof BacklogMdConfigState.Loaded
}

export interface InvalidBacklogMdConfig {
  message: string
  state: typeof BacklogMdConfigState.Invalid
}

export type ParseBacklogMdConfigResult = LoadedBacklogMdConfig | InvalidBacklogMdConfig
