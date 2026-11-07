import { describe, expect, it, spyOn } from 'bun:test'
import { AgentProviderId } from './agent.types'
import { findProviderById, providers } from './registry-service'

describe('registry-service', () => {
  describe('providers', () => {
    it('names every harness of the fixed set once', () => {
      const ids = providers.map(({ id }) => id)

      expect(ids).toEqual(Object.values(AgentProviderId))
    })
  })

  describe('findProviderById', () => {
    it('finds a harness by its id', () => {
      const provider = findProviderById(AgentProviderId.Opencode)

      expect(provider).toMatchObject({ id: AgentProviderId.Opencode })
    })

    it('hands the grants of an agent file to claude-code in its own spelling', () => {
      const provider = findProviderById(AgentProviderId.ClaudeCode)

      const sessionMeta = provider?.createSessionMeta?.({
        model: 'sonnet',
        tools: ['Read', 'Write'],
      })

      expect(sessionMeta).toEqual({ claudeCode: { options: { allowedTools: ['Read', 'Write'] } } })
    })

    it('points claude-code at the Claude CLI on the PATH', () => {
      spyOn(Bun, 'which').mockReturnValueOnce('/usr/bin/claude')
      const provider = findProviderById(AgentProviderId.ClaudeCode)

      const env = provider?.createEnv?.({ model: 'sonnet', tools: [] })

      expect(env).toEqual({ CLAUDE_CODE_EXECUTABLE: '/usr/bin/claude' })
    })

    it('leaves the Claude CLI to the adapter when none is on the PATH', () => {
      spyOn(Bun, 'which').mockReturnValueOnce(null)
      const provider = findProviderById(AgentProviderId.ClaudeCode)

      const env = provider?.createEnv?.({ model: 'sonnet', tools: [] })

      expect(env).toEqual({})
    })

    it('has opencode ask for every tool that the agent file did not grant', () => {
      const provider = findProviderById(AgentProviderId.Opencode)
      const env = provider?.createEnv?.({ model: 'x', tools: ['read', 'edit'] })

      expect(JSON.parse(env?.OPENCODE_CONFIG_CONTENT ?? '{}')).toEqual({
        permission: { '*': 'ask', edit: 'allow', read: 'allow' },
      })
    })

    it('has claude-code ask before a tool that was not granted', () => {
      const provider = findProviderById(AgentProviderId.ClaudeCode)

      expect(provider?.configOptions).toEqual([{ id: 'mode', value: 'default' }])
    })
  })
})
