import { describe, expect, it, spyOn } from 'bun:test'
import { HarnessUnavailableError } from './harness.errors'
import { HarnessId, HarnessProblem } from './harness.types'
import * as Registry from './registry-service'
import { requireHarness } from './require-harness-use-case'

describe('require-harness-use-case', () => {
  describe('requireHarness', () => {
    it('hands back the harness once its executable is installed', () => {
      spyOn(Bun, 'which')
        .mockReturnValueOnce('/usr/bin/claude-agent-acp')
        .mockReturnValueOnce('/usr/bin/claude')

      const harness = requireHarness(HarnessId.ClaudeCode)

      expect(harness).toMatchObject({
        command: 'claude-agent-acp',
        id: HarnessId.ClaudeCode,
      })
    })

    it('names the executable the harness needs besides its own command', () => {
      spyOn(Bun, 'which').mockReturnValueOnce('/usr/bin/claude-agent-acp').mockReturnValueOnce(null)

      const requireWithoutClaude = () => requireHarness(HarnessId.ClaudeCode)

      expect(requireWithoutClaude).toThrow(
        expect.objectContaining({
          unavailableHarness: expect.objectContaining({ command: 'claude' }),
        })
      )
    })

    it('names an executable that is not installed', () => {
      spyOn(Bun, 'which').mockReturnValueOnce(null)

      const requireMissing = () => requireHarness(HarnessId.Opencode)

      expect(requireMissing).toThrow(
        expect.objectContaining({
          unavailableHarness: expect.objectContaining({
            command: 'opencode',
            problem: HarnessProblem.ExecutableMissing,
          }),
        })
      )
    })

    it('lists the known harnesses when the registry lacks the one asked for', () => {
      // biome-ignore lint/security/noSecrets: the name of a spied function is not a secret
      spyOn(Registry, 'findHarnessById').mockReturnValueOnce(undefined)

      const requireUnknown = () => requireHarness(HarnessId.Opencode)

      expect(requireUnknown).toThrow(
        expect.objectContaining({
          unavailableHarness: expect.objectContaining({
            known: ['claude-code', 'opencode'],
            problem: HarnessProblem.Unknown,
          }),
        })
      )
    })

    it('throws the error of the agent component', () => {
      // biome-ignore lint/security/noSecrets: the name of a spied function is not a secret
      spyOn(Registry, 'findHarnessById').mockReturnValueOnce(undefined)

      const requireUnknown = () => requireHarness(HarnessId.Opencode)

      expect(requireUnknown).toThrow(HarnessUnavailableError)
    })
  })
})
