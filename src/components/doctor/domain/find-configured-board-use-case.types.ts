import type { Board, UnknownBoard } from '../../board'

export const ConfiguredBoardState = {
  ConfigUnusable: 'config-unusable',
  Found: 'found',
  Unknown: 'unknown',
} as const

export type ConfiguredBoardState = (typeof ConfiguredBoardState)[keyof typeof ConfiguredBoardState]

/**
 * The config cannot be read, so it is not known which board the project drives.
 */
export interface UnusableConfigBoard {
  state: typeof ConfiguredBoardState.ConfigUnusable
}

export interface FoundConfiguredBoard {
  board: Board
  state: typeof ConfiguredBoardState.Found
}

/**
 * The config names a board that Kannwas has no client for.
 */
export interface UnknownConfiguredBoard {
  boardName: UnknownBoard['boardName']
  state: typeof ConfiguredBoardState.Unknown
}

export type FindConfiguredBoardResult =
  | UnusableConfigBoard
  | FoundConfiguredBoard
  | UnknownConfiguredBoard
