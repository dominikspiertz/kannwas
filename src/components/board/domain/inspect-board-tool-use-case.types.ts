export const BoardToolState = {
  Broken: 'broken',
  Missing: 'missing',
  Ready: 'ready',
  TooOld: 'too-old',
} as const

export type BoardToolState = (typeof BoardToolState)[keyof typeof BoardToolState]

export interface MissingBoardTool {
  state: typeof BoardToolState.Missing
}

export interface BrokenBoardTool {
  message: string
  state: typeof BoardToolState.Broken
}

export interface TooOldBoardTool {
  state: typeof BoardToolState.TooOld
  version: string
}

export interface ReadyBoardTool {
  path: string
  state: typeof BoardToolState.Ready
  version: string
}

export type InspectBoardToolResult =
  | MissingBoardTool
  | BrokenBoardTool
  | TooOldBoardTool
  | ReadyBoardTool
