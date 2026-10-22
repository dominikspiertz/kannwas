import { describe, expect, it } from 'bun:test'
import { createTestTool } from './board.fixtures'
import { inspectBoardTool } from './inspect-board-tool-use-case'
import { BoardToolState } from './inspect-board-tool-use-case.types'

const oldestVersion = '0.0.1'
const futureVersion = '999.0.0'

describe('inspect-board-tool-use-case', () => {
  describe('inspectBoardTool', () => {
    it('finds a tool that is not installed missing', async () => {
      const tool = createTestTool({ executable: 'kannwas-no-such-tool' })

      const result = await inspectBoardTool(tool)

      expect(result).toEqual({ state: BoardToolState.Missing })
    })

    it('finds a tool that meets the minimum version ready', async () => {
      const tool = createTestTool({ executable: process.execPath, minimumVersion: oldestVersion })

      const result = await inspectBoardTool(tool)

      expect(result).toEqual({
        path: process.execPath,
        state: BoardToolState.Ready,
        version: Bun.version,
      })
    })

    it('finds a tool below the minimum version too old and names its version', async () => {
      const tool = createTestTool({ executable: process.execPath, minimumVersion: futureVersion })

      const result = await inspectBoardTool(tool)

      expect(result).toEqual({ state: BoardToolState.TooOld, version: Bun.version })
    })
  })
})
