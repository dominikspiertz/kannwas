import { BoardUnavailableError } from './board.errors'
import type { Board } from './board.types'
import { BoardProblem, BoardSourceState } from './board.types'
import { inspectBoardTool } from './inspect-board-tool-use-case'
import { BoardToolState } from './inspect-board-tool-use-case.types'
import type { RequireBoardInput, RequireBoardResult } from './require-board-use-case.types'

const requireBoardTool = async ({ tool }: Board) => {
  if (!tool) {
    return
  }

  const toolInspectionResult = await inspectBoardTool(tool)

  switch (toolInspectionResult.state) {
    case BoardToolState.Ready:
      return
    case BoardToolState.Missing:
      throw new BoardUnavailableError({ problem: BoardProblem.ToolMissing, tool })
    case BoardToolState.Broken:
      throw new BoardUnavailableError({
        message: toolInspectionResult.message,
        problem: BoardProblem.ToolBroken,
        tool,
      })
    case BoardToolState.TooOld:
      throw new BoardUnavailableError({
        problem: BoardProblem.ToolTooOld,
        tool,
        version: toolInspectionResult.version,
      })
    default:
      return toolInspectionResult satisfies never
  }
}

export const requireBoard = async ({
  board,
  projectDir,
}: RequireBoardInput): Promise<RequireBoardResult> => {
  await requireBoardTool(board)

  const sourceInspectionResult = await board.inspectSource(projectDir)

  switch (sourceInspectionResult.state) {
    case BoardSourceState.Found:
      return { statuses: sourceInspectionResult.statuses }
    case BoardSourceState.Missing:
      throw new BoardUnavailableError({
        boardName: board.name,
        hint: sourceInspectionResult.hint,
        problem: BoardProblem.SourceMissing,
      })
    case BoardSourceState.Invalid:
      throw new BoardUnavailableError({
        boardName: board.name,
        message: sourceInspectionResult.message,
        problem: BoardProblem.SourceInvalid,
      })
    default:
      return sourceInspectionResult satisfies never
  }
}
