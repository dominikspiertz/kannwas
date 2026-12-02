import { BoardProblem, BoardUnavailableError } from '../../board'
import type { CheckResult } from './doctor.types'
import { CheckState } from './doctor.types'
import type { FindConfiguredBoardResult } from './find-configured-board-use-case.types'
import { ConfiguredBoardState } from './find-configured-board-use-case.types'

/**
 * The check result of a board check that cannot go on because the config names no usable board.
 */
export const describeBoardNotFound = (
  findConfiguredBoardResult: Exclude<FindConfiguredBoardResult, { board: unknown }>
): CheckResult => {
  switch (findConfiguredBoardResult.state) {
    case ConfiguredBoardState.ConfigUnusable:
      return {
        state: CheckState.Skipped,
        summary: 'The config does not load, so it is not known which board the project drives.',
      }
    case ConfiguredBoardState.Unknown:
      return {
        state: CheckState.Failed,
        summary: BoardUnavailableError.describe({
          boardName: findConfiguredBoardResult.boardName,
          problem: BoardProblem.Unknown,
        }),
      }
    default:
      return findConfiguredBoardResult satisfies never
  }
}
