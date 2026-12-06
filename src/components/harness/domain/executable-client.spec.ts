import { describe, expect, it, spyOn } from 'bun:test'
import { findMissingExecutable } from './executable-client'
import type { Harness } from './harness.types'
import { HarnessId } from './harness.types'

const harness: Harness = {
  args: [],
  command: 'harness',
  id: HarnessId.Opencode,
  neededExecutables: ['helper'],
}

describe('executable-client', () => {
  describe('findMissingExecutable', () => {
    it('finds nothing missing when every executable is on the PATH', () => {
      spyOn(Bun, 'which')
        .mockReturnValueOnce('/usr/bin/harness')
        .mockReturnValueOnce('/usr/bin/helper')

      const missingExecutable = findMissingExecutable(harness)

      expect(missingExecutable).toBeUndefined()
    })

    it('names the command of the harness when it is missing', () => {
      spyOn(Bun, 'which').mockReturnValueOnce(null)

      const missingExecutable = findMissingExecutable(harness)

      expect(missingExecutable).toBe('harness')
    })

    it('names an executable the harness needs besides its command', () => {
      spyOn(Bun, 'which').mockReturnValueOnce('/usr/bin/harness').mockReturnValueOnce(null)

      const missingExecutable = findMissingExecutable(harness)

      expect(missingExecutable).toBe('helper')
    })
  })
})
