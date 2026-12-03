import { describe, expect, it, spyOn } from 'bun:test'
import { foreignValue } from '../../../shared/utils/testing/foreign-value'
import { createTestConfig } from '../../definition/domain/config.fixtures'
import { createTestBoard, createTestTool } from './board.fixtures'
import { BoardProblem, BoardSourceState } from './board.types'
import * as InspectBoardToolUseCase from './inspect-board-tool-use-case'
import { BoardToolState } from './inspect-board-tool-use-case.types'
import { requireBoard } from './require-board-use-case'

const statuses = createTestConfig().stages.map(({ label }) => label)

describe('require-board-use-case', () => {
  describe('requireBoard', () => {
    it('refuses a tool that does not run and passes on why', async () => {
      const tool = createTestTool()
      const board = createTestBoard({ tool })
      spyOn(InspectBoardToolUseCase, 'inspectBoardTool').mockResolvedValueOnce({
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

    it('goes on to the source past a tool value outside the known set', async () => {
      const foreignInput = { state: foreignValue } as never
      spyOn(InspectBoardToolUseCase, 'inspectBoardTool').mockResolvedValueOnce(foreignInput)
      const source = { state: BoardSourceState.Found, statuses }
      const board = createTestBoard({ source, tool: createTestTool() })

      const foreignResult = await requireBoard({ board, projectDir: '/project' })

      expect(foreignResult).toEqual({ statuses: source.statuses })
    })

    it('hands back a value outside the known set unchanged', async () => {
      const foreignInput = { state: foreignValue } as never
      const board = createTestBoard({ source: foreignInput })

      const foreignResult = await requireBoard({ board, projectDir: '/project' })

      expect(foreignResult).toBe(foreignInput)
    })
  })
})
