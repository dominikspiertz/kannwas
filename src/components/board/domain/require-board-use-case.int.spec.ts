import { describe, expect, it } from 'bun:test'
import { createTestBoard, createTestTool } from './board.fixtures'
import { BoardProblem, BoardSourceState } from './board.types'
import { requireBoard } from './require-board-use-case'

const projectDir = '/project'
const missingTool = createTestTool({ executable: 'kannwas-no-such-tool' })
const oldestVersion = '0.0.1'
const futureVersion = '999.0.0'

describe('require-board-use-case', () => {
  describe('requireBoard', () => {
    it('returns the statuses of a board without a tool', async () => {
      const board = createTestBoard()

      const result = await requireBoard({ board, projectDir })

      expect(result).toEqual({ statuses: ['To Do', 'In Progress', 'Done'] })
    })

    it('refuses a board whose tool is not installed', async () => {
      const board = createTestBoard({ tool: missingTool })

      const requireMissingTool = requireBoard({ board, projectDir })

      await expect(requireMissingTool).rejects.toThrow(
        expect.objectContaining({
          unavailableBoard: { problem: BoardProblem.ToolMissing, tool: missingTool },
        })
      )
    })

    it('refuses a tool that is too old and passes on its version', async () => {
      const tool = createTestTool({ executable: process.execPath, minimumVersion: futureVersion })
      const board = createTestBoard({ tool })

      const requireOldTool = requireBoard({ board, projectDir })

      await expect(requireOldTool).rejects.toThrow(
        expect.objectContaining({
          unavailableBoard: { problem: BoardProblem.ToolTooOld, tool, version: Bun.version },
        })
      )
    })

    it('accepts a tool that is current', async () => {
      const tool = createTestTool({ executable: process.execPath, minimumVersion: oldestVersion })
      const board = createTestBoard({ tool })

      const result = await requireBoard({ board, projectDir })

      expect(result).toEqual({ statuses: ['To Do', 'In Progress', 'Done'] })
    })

    it('refuses a board that is not in the directory and passes on the hint', async () => {
      const board = createTestBoard({
        source: { hint: 'Run init.', state: BoardSourceState.Missing },
      })

      const requireMissingBoard = requireBoard({ board, projectDir })

      await expect(requireMissingBoard).rejects.toThrow(
        expect.objectContaining({
          unavailableBoard: {
            boardName: 'test-board',
            hint: 'Run init.',
            problem: BoardProblem.SourceMissing,
          },
        })
      )
    })

    it('refuses a board whose config cannot be read and passes on the reason', async () => {
      const board = createTestBoard({
        source: { message: 'bad yaml', state: BoardSourceState.Invalid },
      })

      const requireUnreadableBoard = requireBoard({ board, projectDir })

      await expect(requireUnreadableBoard).rejects.toThrow(
        expect.objectContaining({
          unavailableBoard: {
            boardName: 'test-board',
            message: 'bad yaml',
            problem: BoardProblem.SourceInvalid,
          },
        })
      )
    })
  })
})
