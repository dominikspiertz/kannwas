import { BoardUnavailableError } from './board.errors'
import type { Board } from './board.types'
import { BoardProblem } from './board.types'
import { findBoardByName } from './registry-service'
import type { RequireBoardByNameInput } from './require-board-by-name-use-case.types'
import { requireBoard } from './require-board-use-case'

/**
 * The board the config names, once its executable and its source are known to work.
 */
export const requireBoardByName = async ({
  name,
  projectDir,
}: RequireBoardByNameInput): Promise<Board> => {
  const board = findBoardByName(name)

  if (!board) {
    throw new BoardUnavailableError({ boardName: name, problem: BoardProblem.Unknown })
  }

  await requireBoard({ board, projectDir })

  return board
}
