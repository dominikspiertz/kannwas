import { describe, expect, it, spyOn } from 'bun:test'
import { runToolVersion } from './tool-client'

describe('tool-client', () => {
  describe('runToolVersion', () => {
    it('reports a program that cannot start instead of throwing', async () => {
      spyOn(Bun, 'spawn').mockImplementationOnce(() => {
        throw new Error('spawn failed')
      })

      const toolVersionRun = await runToolVersion('/usr/bin/tool')

      expect(toolVersionRun).toEqual({ hasRun: false, message: 'spawn failed' })
    })
  })
})
