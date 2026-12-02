import { describeBoardNotFound } from './describe-board-service'
import { describeBoardSource } from './describe-board-source-service'
import type { CheckInput } from './doctor.types'
import { findConfiguredBoard } from './find-configured-board-use-case'
import { ConfiguredBoardState } from './find-configured-board-use-case.types'

export const checkBoardSource = async ({ projectDir }: CheckInput) => {
  const findConfiguredBoardResult = await findConfiguredBoard(projectDir)

  if (findConfiguredBoardResult.state !== ConfiguredBoardState.Found) {
    return describeBoardNotFound(findConfiguredBoardResult)
  }

  const { board } = findConfiguredBoardResult
  const inspectSourceResult = await board.inspectSource(projectDir)

  return describeBoardSource(board.name, inspectSourceResult)
}
