import { describe, expect, it } from 'bun:test'
import { Glob } from 'bun'
import { assetsDir } from './paths'

describe('paths', () => {
  describe('assetsDir', () => {
    it('points at an existing folder', async () => {
      const assetEntries = await Array.fromAsync(new Glob('*').scan({ cwd: assetsDir, dot: true }))

      expect(assetEntries).toBeArray()
    })
  })
})
