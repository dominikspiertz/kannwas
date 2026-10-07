import { describe, expect, it } from 'bun:test'
import { assetsDir } from './assets'

describe('assets', () => {
  describe('assetsDir', () => {
    it('points at an existing folder', async () => {
      const entries = await Array.fromAsync(new Bun.Glob('*').scan({ cwd: assetsDir, dot: true }))
      expect(entries).toBeArray()
    })
  })
})
