import { AppError } from '../../../shared/errors'
import type { UnavailableBoard } from './board.types'
import { BoardProblem } from './board.types'

export class BoardUnavailableError extends AppError {
  readonly unavailableBoard: UnavailableBoard

  static describe(unavailableBoard: UnavailableBoard) {
    switch (unavailableBoard.problem) {
      case BoardProblem.ToolMissing: {
        const { executable } = unavailableBoard.tool

        return `Kannwas drives this board through "${executable}", but it is not installed or not on your PATH.`
      }
      case BoardProblem.ToolBroken: {
        const { executable } = unavailableBoard.tool

        return `Kannwas found "${executable}" but could not run it: ${unavailableBoard.message}`
      }
      case BoardProblem.ToolTooOld: {
        const { executable, minimumVersion } = unavailableBoard.tool

        return `"${executable}" ${unavailableBoard.version} is too old. Kannwas needs ${minimumVersion} or newer.`
      }
      case BoardProblem.SourceMissing:
        return `Kannwas cannot find ${unavailableBoard.boardName} in this directory. ${unavailableBoard.hint}`
      case BoardProblem.SourceInvalid:
        return `Kannwas cannot read ${unavailableBoard.boardName} in this directory: ${unavailableBoard.message}`
      case BoardProblem.Unknown:
        return `The config names the board "${unavailableBoard.boardName}", which Kannwas cannot drive.`
      default:
        return unavailableBoard satisfies never
    }
  }

  constructor(unavailableBoard: UnavailableBoard) {
    super('board-unavailable', BoardUnavailableError.describe(unavailableBoard))
    this.unavailableBoard = unavailableBoard
  }
}
