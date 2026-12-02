import { describe, expect, it, spyOn } from 'bun:test'
import type { AgentProvider } from './agent.types'
import { AgentProviderId } from './agent.types'
import { findMissingExecutable } from './executable-client'

const provider: AgentProvider = {
  args: [],
  command: 'harness',
  id: AgentProviderId.Opencode,
  neededExecutables: ['helper'],
}

describe('executable-client', () => {
  describe('findMissingExecutable', () => {
    it('finds nothing missing when every executable is on the PATH', () => {
      spyOn(Bun, 'which')
        .mockReturnValueOnce('/usr/bin/harness')
        .mockReturnValueOnce('/usr/bin/helper')

      const missingExecutable = findMissingExecutable(provider)

      expect(missingExecutable).toBeUndefined()
    })

    it('names the command of the harness when it is missing', () => {
      spyOn(Bun, 'which').mockReturnValueOnce(null)

      const missingExecutable = findMissingExecutable(provider)

      expect(missingExecutable).toBe('harness')
    })

    it('names an executable the harness needs besides its command', () => {
      spyOn(Bun, 'which').mockReturnValueOnce('/usr/bin/harness').mockReturnValueOnce(null)

      const missingExecutable = findMissingExecutable(provider)

      expect(missingExecutable).toBe('helper')
    })
  })
})
