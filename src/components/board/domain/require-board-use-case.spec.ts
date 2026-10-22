import { describe, expect, it, spyOn } from 'bun:test'
import { createTestBoard, createTestTool } from './board.fixtures'
import { BoardProblem } from './board.types'
import * as inspectBoardToolUseCase from './inspect-board-tool-use-case'
import { BoardToolState } from './inspect-board-tool-use-case.types'
import { requireBoard } from './require-board-use-case'

describe('require-board-use-case', () => {
  describe('requireBoard', () => {
    it('refuses a tool that does not run and passes on why', async () => {
      const tool = createTestTool()
      const board = createTestBoard({ tool })
      spyOn(inspectBoardToolUseCase, 'inspectBoardTool').mockResolvedValueOnce({
        message: '"--version" exited with code 2: nope',
        state: BoardToolState.Broken,
      })

      const requireBrokenTool = requireBoard({ board, projectDir: '/project' })

      await expect(requireBrokenTool).rejects.toThrow(
        expect.objectContaining({
          unavailableBoard: {
            message: '"--version" exited with code 2: nope',
            problem: BoardProblem.ToolBroken,
            tool,
          },
        })
      )
    })
  })
})
