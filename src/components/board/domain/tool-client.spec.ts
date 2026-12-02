import { describe, expect, it, spyOn } from 'bun:test'
import { runTool, runToolVersion } from './tool-client'

describe('tool-client', () => {
  describe('runTool', () => {
    it('reports an executable that cannot start instead of throwing', async () => {
      spyOn(Bun, 'spawn').mockImplementationOnce(() => {
        throw new Error('spawn failed')
      })

      const runToolResult = await runTool({ args: [], executable: '/usr/bin/tool' })

      expect(runToolResult).toEqual({ hasRun: false, message: 'spawn failed' })
    })
  })

  describe('runToolVersion', () => {
    it('reports an executable that cannot start instead of throwing', async () => {
      spyOn(Bun, 'spawn').mockImplementationOnce(() => {
        throw new Error('spawn failed')
      })

      const toolVersionRun = await runToolVersion('/usr/bin/tool')

      expect(toolVersionRun).toEqual({ hasRun: false, message: 'spawn failed' })
    })
  })
})
