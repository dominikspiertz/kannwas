import { describe, expect, it } from 'bun:test'
import { isBinaryPath } from './binary-service'

describe('binary-service', () => {
  describe('isBinaryPath', () => {
    it.each([
      ['a path in the project folder', 'tools/claude'],
      ['a path that starts with a dot', './claude'],
      ['an absolute path', '/usr/local/bin/claude'],
      ['a path that starts with a tilde', '~/claude'],
    ])('is true for %s', (_, binary) => {
      const result = isBinaryPath(binary)

      expect(result).toBe(true)
    })

    it('is false for a name without a slash', () => {
      const result = isBinaryPath('myclaude')

      expect(result).toBe(false)
    })
  })
})
