import { describe, expect, it, spyOn } from 'bun:test'
import { AgentRunError } from './agent.errors'
import { AgentProviderId, AgentRunProblem } from './agent.types'
import * as Registry from './registry-service'
import { requireProvider } from './require-provider-use-case'

describe('require-provider-use-case', () => {
  describe('requireProvider', () => {
    it('hands back the harness once its executable is installed', () => {
      spyOn(Bun, 'which')
        .mockReturnValueOnce('/usr/bin/claude-agent-acp')
        .mockReturnValueOnce('/usr/bin/claude')

      const provider = requireProvider(AgentProviderId.ClaudeCode)

      expect(provider).toMatchObject({
        command: 'claude-agent-acp',
        id: AgentProviderId.ClaudeCode,
      })
    })

    it('names the executable the harness needs besides its own command', () => {
      spyOn(Bun, 'which').mockReturnValueOnce('/usr/bin/claude-agent-acp').mockReturnValueOnce(null)

      const requireWithoutClaude = () => requireProvider(AgentProviderId.ClaudeCode)

      expect(requireWithoutClaude).toThrow(
        expect.objectContaining({
          agentRunFailure: expect.objectContaining({ command: 'claude' }),
        })
      )
    })

    it('names an executable that is not installed', () => {
      spyOn(Bun, 'which').mockReturnValueOnce(null)

      const requireMissing = () => requireProvider(AgentProviderId.Opencode)

      expect(requireMissing).toThrow(
        expect.objectContaining({
          agentRunFailure: expect.objectContaining({
            command: 'opencode',
            problem: AgentRunProblem.ProviderUnavailable,
          }),
        })
      )
    })

    it('lists the known harnesses when the registry lacks the one asked for', () => {
      spyOn(Registry, 'findProviderById').mockReturnValueOnce(undefined)

      const requireUnknown = () => requireProvider(AgentProviderId.Opencode)

      expect(requireUnknown).toThrow(
        expect.objectContaining({
          agentRunFailure: expect.objectContaining({
            known: ['claude-code', 'opencode'],
            problem: AgentRunProblem.UnknownProvider,
          }),
        })
      )
    })

    it('throws the error of the agent component', () => {
      spyOn(Registry, 'findProviderById').mockReturnValueOnce(undefined)

      const requireUnknown = () => requireProvider(AgentProviderId.Opencode)

      expect(requireUnknown).toThrow(AgentRunError)
    })
  })
})
