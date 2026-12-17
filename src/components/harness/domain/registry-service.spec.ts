import { describe, expect, it } from 'bun:test'
import { HarnessId } from './harness.types'
import { findHarnessById, harnesses } from './registry-service'

describe('registry-service', () => {
  describe('harnesses', () => {
    it('names every harness of the fixed set once', () => {
      const harnessIds = harnesses.map(({ id }) => id)
      expect(harnessIds).toEqual(Object.values(HarnessId))
    })
  })

  // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
  describe('findHarnessById', () => {
    it('finds a harness by its id', () => {
      const harness = findHarnessById(HarnessId.Opencode)
      expect(harness).toMatchObject({ id: HarnessId.Opencode })
    })

    it('has claude-code run the granted tools without asking', () => {
      const harness = findHarnessById(HarnessId.ClaudeCode)

      const sessionMeta = harness?.createSessionMeta?.({
        model: 'sonnet',
        tools: ['Read', 'Write'],
      })

      expect(sessionMeta).toMatchObject({
        claudeCode: { options: { allowedTools: ['Read', 'Write', 'Skill'] } },
      })
    })

    it('has claude-code ask before every MCP tool, whatever the allow rules of the user say', () => {
      const harness = findHarnessById(HarnessId.ClaudeCode)
      const sessionMeta = harness?.createSessionMeta?.({ model: 'sonnet', tools: ['mcp__jira'] })

      expect(sessionMeta).toMatchObject({
        claudeCode: { options: { settings: { permissions: { ask: ['mcp__*'] } } } },
      })
    })

    it('offers the claude-code model no built-in tool beyond the grants', () => {
      const harness = findHarnessById(HarnessId.ClaudeCode)

      const sessionMeta = harness?.createSessionMeta?.({
        model: 'sonnet',
        tools: ['Read', 'Write'],
      })

      expect(sessionMeta).toMatchObject({
        claudeCode: { options: { tools: ['Read', 'Write', 'Skill'] } },
      })
    })

    it('offers the claude-code model the tool of a grant that has a pattern', () => {
      const harness = findHarnessById(HarnessId.ClaudeCode)

      const sessionMeta = harness?.createSessionMeta?.({
        model: 'sonnet',
        tools: ['Bash(git status)', 'Bash(git diff:*)', 'Read'],
      })

      expect(sessionMeta).toMatchObject({
        claudeCode: { options: { tools: ['Bash', 'Read', 'Skill'] } },
      })
    })

    it('offers the claude-code model only the skills when the agent file grants no tool', () => {
      const harness = findHarnessById(HarnessId.ClaudeCode)
      const sessionMeta = harness?.createSessionMeta?.({ model: 'sonnet', tools: [] })

      expect(sessionMeta).toMatchObject({ claudeCode: { options: { tools: ['Skill'] } } })
    })

    it('keeps the skills for claude-code whatever the grants', () => {
      const harness = findHarnessById(HarnessId.ClaudeCode)
      const sessionMeta = harness?.createSessionMeta?.({ model: 'sonnet', tools: [] })

      expect(sessionMeta).toMatchObject({
        claudeCode: { options: { allowedTools: ['Skill'], tools: ['Skill'] } },
      })
    })

    it('has claude-code drive the claude executable', () => {
      const harness = findHarnessById(HarnessId.ClaudeCode)
      expect(harness?.drivenExecutable).toBe('claude')
    })

    it('points claude-code at the claude executable it was found at', () => {
      const harness = findHarnessById(HarnessId.ClaudeCode)

      const env = harness?.createEnv?.({
        drivenExecutablePath: '/opt/claude',
        model: 'sonnet',
        tools: [],
      })

      expect(env).toEqual({ CLAUDE_CODE_EXECUTABLE: '/opt/claude' })
    })

    it('leaves the claude executable to claude-agent-acp when it was not found', () => {
      const harness = findHarnessById(HarnessId.ClaudeCode)

      const env = harness?.createEnv?.({ model: 'sonnet', tools: [] })

      expect(env).toEqual({})
    })

    it('has opencode deny every tool that the agent file did not grant', () => {
      const harness = findHarnessById(HarnessId.Opencode)
      const env = harness?.createEnv?.({ model: 'x', tools: ['read', 'edit'] })
      const opencodeConfig = JSON.parse(env?.OPENCODE_CONFIG_CONTENT ?? '{}')

      expect(opencodeConfig).toMatchObject({
        permission: { '*': 'deny', edit: 'allow', read: 'allow' },
      })
    })

    it('keeps the skills for opencode whatever the grants', () => {
      const harness = findHarnessById(HarnessId.Opencode)
      const env = harness?.createEnv?.({ model: 'x', tools: [] })
      const opencodeConfig = JSON.parse(env?.OPENCODE_CONFIG_CONTENT ?? '{}')

      expect(opencodeConfig).toMatchObject({
        permission: { skill: 'allow' },
      })
    })

    it('gives the build agent of opencode the same rules, so a project agent cannot widen them', () => {
      const harness = findHarnessById(HarnessId.Opencode)
      const env = harness?.createEnv?.({ model: 'x', tools: ['read'] })
      const opencodeConfig = JSON.parse(env?.OPENCODE_CONFIG_CONTENT ?? '{}')

      expect(opencodeConfig).toMatchObject({
        agent: { build: { permission: { '*': 'deny', read: 'allow' } } },
        default_agent: 'build',
      })
    })

    it('has claude-code ask before a tool that was not granted', () => {
      const harness = findHarnessById(HarnessId.ClaudeCode)
      expect(harness?.configOptions).toEqual([{ id: 'mode', value: 'default' }])
    })
  })
})
