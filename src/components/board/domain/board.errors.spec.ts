import { describe, expect, it } from 'bun:test'
import { AppError } from '../../../shared/errors'
import { foreignValue } from '../../../shared/utils/testing/foreign-value'
import { BoardUnavailableError } from './board.errors'
import { createTestTool } from './board.fixtures'
import { BoardProblem } from './board.types'

const tool = createTestTool({
  executable: 'backlog',
  minimumVersion: '1.48.0',
})

describe('board.errors', () => {
  describe('BoardUnavailableError', () => {
    it.each([
      [
        'a missing tool',
        { problem: BoardProblem.ToolMissing, tool },
        'Kannwas drives this board through "backlog", but it is not installed or not on your PATH.',
      ],
      [
        'a tool that does not run',
        { message: 'permission denied', problem: BoardProblem.ToolBroken, tool },
        'Kannwas found "backlog" but could not run it: permission denied',
      ],
      [
        'a tool that is too old',
        { problem: BoardProblem.ToolTooOld, tool, version: '1.0.0' },
        '"backlog" 1.0.0 is too old. Kannwas needs 1.48.0 or newer.',
      ],
      [
        'a board that is not in the directory',
        {
          boardName: 'backlog-md',
          hint: 'Run "backlog init".',
          problem: BoardProblem.SourceMissing,
        },
        'Kannwas cannot find backlog-md in this directory. Run "backlog init".',
      ],
      [
        'a board whose config cannot be read',
        {
          boardName: 'backlog-md',
          message: 'statuses: required',
          problem: BoardProblem.SourceInvalid,
        },
        'Kannwas cannot read backlog-md in this directory: statuses: required',
      ],
      [
        'a board no adapter drives',
        { boardName: 'jira', problem: BoardProblem.Unknown },
        'The config names the board "jira", which Kannwas cannot drive.',
      ],
    ])('says what is wrong for %s', (_, unavailableBoard, expectedMessage) => {
      const error = new BoardUnavailableError(unavailableBoard)
      expect(error.message).toBe(expectedMessage)
    })

    it('hands back a value outside the known set unchanged', () => {
      const foreignInput = { problem: foreignValue } as never

      const foreignResult = BoardUnavailableError.describe(foreignInput)

      expect(foreignResult).toBe(foreignInput)
    })

    it('is an AppError', () => {
      const error = new BoardUnavailableError({ problem: BoardProblem.ToolMissing, tool })
      expect(error).toBeInstanceOf(AppError)
    })

    it('carries the problem for the caller', () => {
      const unavailableBoard = { problem: BoardProblem.ToolMissing, tool }
      const error = new BoardUnavailableError(unavailableBoard)

      expect(error.unavailableBoard).toBe(unavailableBoard)
    })
  })
})
