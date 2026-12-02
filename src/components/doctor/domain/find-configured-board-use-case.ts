import { findBoardByName } from '../../board'
import { ConfigState, inspectConfig } from '../../definition'
import type { FindConfiguredBoardResult } from './find-configured-board-use-case.types'
import { ConfiguredBoardState } from './find-configured-board-use-case.types'

/**
 * The board the config names. It only reads the config file, so it answers with no store and no
 * daemon.
 */
export const findConfiguredBoard = async (
  projectDir: string
): Promise<FindConfiguredBoardResult> => {
  const inspectConfigResult = await inspectConfig(projectDir)

  if (inspectConfigResult.state !== ConfigState.Loaded) {
    return { state: ConfiguredBoardState.ConfigUnusable }
  }

  const boardName = inspectConfigResult.config.board.adapter
  const board = findBoardByName(boardName)

  if (!board) {
    return { boardName, state: ConfiguredBoardState.Unknown }
  }

  return { board, state: ConfiguredBoardState.Found }
}
