import { describe, expect, it, spyOn } from 'bun:test'
import { createTestTool } from './board.fixtures'
import { inspectBoardTool } from './inspect-board-tool-use-case'
import { BoardToolState } from './inspect-board-tool-use-case.types'
import * as ToolClient from './tool-client'

describe('inspect-board-tool-use-case', () => {
  describe('inspectBoardTool', () => {
    it('finds a tool that cannot start broken and passes on why', async () => {
      const tool = createTestTool({ executable: process.execPath })
      spyOn(ToolClient, 'runToolVersion').mockResolvedValueOnce({
        hasRun: false,
        message: 'spawn failed',
      })

      const result = await inspectBoardTool(tool)

      expect(result).toEqual({ message: 'spawn failed', state: BoardToolState.Broken })
    })
  })
})
