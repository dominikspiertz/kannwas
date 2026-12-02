import type { BoardTool, InspectBoardToolResult } from '../../board'
import { BoardProblem, BoardToolState, BoardUnavailableError } from '../../board'
import type { CheckResult } from './doctor.types'
import { CheckState } from './doctor.types'

/**
 * The board is not driven through an executable, so there is nothing to look up.
 */
export const boardWithoutTool: CheckResult = {
  state: CheckState.Skipped,
  summary: 'The board is not driven through an executable.',
}

/**
 * The check result for the executable the board is driven through.
 */
export const describeBoardTool = (
  tool: BoardTool,
  inspectBoardToolResult: InspectBoardToolResult
): CheckResult => {
  switch (inspectBoardToolResult.state) {
    case BoardToolState.Ready:
      return {
        state: CheckState.Ok,
        summary: `"${tool.executable}" ${inspectBoardToolResult.version} is installed.`,
      }
    case BoardToolState.Missing:
      return {
        state: CheckState.Failed,
        summary: BoardUnavailableError.describe({ problem: BoardProblem.ToolMissing, tool }),
      }
    case BoardToolState.Broken:
      return {
        state: CheckState.Failed,
        summary: BoardUnavailableError.describe({
          message: inspectBoardToolResult.message,
          problem: BoardProblem.ToolBroken,
          tool,
        }),
      }
    case BoardToolState.TooOld:
      return {
        state: CheckState.Failed,
        summary: BoardUnavailableError.describe({
          problem: BoardProblem.ToolTooOld,
          tool,
          version: inspectBoardToolResult.version,
        }),
      }
    default:
      return inspectBoardToolResult satisfies never
  }
}
