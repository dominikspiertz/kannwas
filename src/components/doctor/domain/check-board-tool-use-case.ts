import { inspectBoardTool } from '../../board'
import { describeBoardNotFound } from './describe-board-service'
import { boardWithoutTool, describeBoardTool } from './describe-board-tool-service'
import type { CheckInput } from './doctor.types'
import { findConfiguredBoard } from './find-configured-board-use-case'
import { ConfiguredBoardState } from './find-configured-board-use-case.types'

export const checkBoardTool = async ({ projectDir }: CheckInput) => {
  const findConfiguredBoardResult = await findConfiguredBoard(projectDir)

  if (findConfiguredBoardResult.state !== ConfiguredBoardState.Found) {
    return describeBoardNotFound(findConfiguredBoardResult)
  }

  const { tool } = findConfiguredBoardResult.board

  if (!tool) {
    return boardWithoutTool
  }

  const inspectBoardToolResult = await inspectBoardTool(tool)

  return describeBoardTool(tool, inspectBoardToolResult)
}
