import { describe, expect, it } from 'bun:test'
import { foreignValue } from '../../../shared/utils/testing/foreign-value'
import { BoardToolState } from '../../board'
import { createTestTool } from '../../board/domain/board.fixtures'
import { describeBoardTool } from './describe-board-tool-service'
import { CheckState } from './doctor.types'

describe('describe-board-tool-service', () => {
  describe('describeBoardTool', () => {
    const tool = createTestTool({ executable: 'backlog', minimumVersion: '1.49.0' })

    it('is ok and names the version when the executable is ready', () => {
      const checkResult = describeBoardTool(tool, {
        path: '/usr/bin/backlog',
        state: BoardToolState.Ready,
        version: '1.50.0',
      })

      expect(checkResult).toEqual({
        state: CheckState.Ok,
        summary: '"backlog" 1.50.0 is installed.',
      })
    })

    it('fails when the executable is not installed', () => {
      const checkResult = describeBoardTool(tool, { state: BoardToolState.Missing })

      expect(checkResult).toEqual({
        state: CheckState.Failed,
        summary:
          'Kannwas drives this board through "backlog", but it is not installed or not on your PATH.',
      })
    })

    it('fails when the executable cannot run', () => {
      const checkResult = describeBoardTool(tool, {
        message: 'permission denied',
        state: BoardToolState.Broken,
      })

      expect(checkResult).toEqual({
        state: CheckState.Failed,
        summary: 'Kannwas found "backlog" but could not run it: permission denied',
      })
    })

    it('fails when the executable is older than the minimum version', () => {
      const checkResult = describeBoardTool(tool, {
        state: BoardToolState.TooOld,
        version: '1.40.0',
      })

      expect(checkResult).toEqual({
        state: CheckState.Failed,
        summary: '"backlog" 1.40.0 is too old. Kannwas needs 1.49.0 or newer.',
      })
    })

    it('hands back a value outside the known set unchanged', () => {
      const foreignInput = { state: foreignValue } as never

      const foreignResult = describeBoardTool(tool, foreignInput)

      expect(foreignResult).toBe(foreignInput)
    })
  })
})
