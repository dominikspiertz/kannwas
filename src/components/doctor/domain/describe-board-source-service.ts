import { Separator } from '../../../shared/utils'
import type { Board, InspectSourceResult } from '../../board'
import { BoardProblem, BoardSourceState, BoardUnavailableError } from '../../board'
import type { CheckResult } from './doctor.types'
import { CheckState } from './doctor.types'

/**
 * The check result for the files of the board in the project.
 */
export const describeBoardSource = (
  boardName: Board['name'],
  inspectSourceResult: InspectSourceResult
): CheckResult => {
  switch (inspectSourceResult.state) {
    case BoardSourceState.Found:
      return {
        state: CheckState.Ok,
        summary: `${boardName} is found with the statuses ${inspectSourceResult.statuses.join(Separator.Comma)}.`,
      }
    case BoardSourceState.Missing:
      return {
        state: CheckState.Failed,
        summary: BoardUnavailableError.describe({
          boardName,
          hint: inspectSourceResult.hint,
          problem: BoardProblem.SourceMissing,
        }),
      }
    case BoardSourceState.Invalid:
      return {
        state: CheckState.Failed,
        summary: BoardUnavailableError.describe({
          boardName,
          message: inspectSourceResult.message,
          problem: BoardProblem.SourceInvalid,
        }),
      }
    default:
      return inspectSourceResult satisfies never
  }
}
