import type { BoardTool } from './board.types'
import type { InspectBoardToolResult } from './inspect-board-tool-use-case.types'
import { BoardToolState } from './inspect-board-tool-use-case.types'
import { runToolVersion } from './tool-client'
import { judgeVersionRun } from './tool-service'

export const inspectBoardTool = async (tool: BoardTool): Promise<InspectBoardToolResult> => {
  const { executable } = tool
  const path = Bun.which(executable)

  if (!path) {
    return { state: BoardToolState.Missing }
  }

  const versionRun = await runToolVersion(path)

  if (!versionRun.hasRun) {
    return { message: versionRun.message, state: BoardToolState.Broken }
  }

  return judgeVersionRun(tool, path, versionRun)
}
