import type { Board, InspectSourceResult } from './board.types'

export interface InspectBoardsInput {
  projectDir: Parameters<Board['inspectSource']>[0]
}

export interface InspectedBoard {
  board: Board
  source: InspectSourceResult
}
