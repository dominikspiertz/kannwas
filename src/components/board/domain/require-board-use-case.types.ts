import type { Board, FoundBoardSource } from './board.types'

export interface RequireBoardInput {
  board: Board
  projectDir: Parameters<Board['inspectSource']>[0]
}

export type RequireBoardResult = Pick<FoundBoardSource, 'statuses'>
