import { describe, expect, it } from 'bun:test'
import { createTestAgent, renderTestAgentFile } from './agent.fixtures'
import { AgentFileState, AgentWorkspace } from './agent.types'
import { parseAgentFile } from './parse-agent-service'

describe('parse-agent-service', () => {
  describe('parseAgentFile', () => {
    it('loads the agent and fills the workspace default', () => {
      const agent = createTestAgent()

      const result = parseAgentFile(renderTestAgentFile(agent))

      expect(result).toMatchObject({
        agent: { ...agent, workspace: AgentWorkspace.Repo },
        state: AgentFileState.Loaded,
      })
    })

    it('returns the text below the frontmatter verbatim as the agent prompt', () => {
      const agentPrompt = '\nYou verify.\n\n---\nStill body.\n'

      const result = parseAgentFile(renderTestAgentFile(createTestAgent(), agentPrompt))

      expect(result).toMatchObject({ agentPrompt })
    })

    it('returns an empty agent prompt when nothing follows the frontmatter', () => {
      const result = parseAgentFile(renderTestAgentFile(createTestAgent()).trimEnd())
      expect(result).toMatchObject({ agentPrompt: '' })
    })

    it('reads a file with Windows line endings', () => {
      const result = parseAgentFile(renderTestAgentFile(createTestAgent()).replaceAll('\n', '\r\n'))
      expect(result.state).toBe(AgentFileState.Loaded)
    })

    it.each([
      ['no frontmatter', 'You verify.\n'],
      ['an empty frontmatter', '---\n---\nYou verify.\n'],
      ['empty text', ''],
    ])('reports %s as invalid', (_, text) => {
      const result = parseAgentFile(text)

      expect(result).toEqual({
        issues: [
          {
            message: 'The file must start with a frontmatter block between two --- lines',
            path: '',
          },
        ],
        state: AgentFileState.Invalid,
      })
    })

    it('reports a YAML syntax error as invalid', () => {
      const result = parseAgentFile('---\ntools: [\n---\n')
      expect(result.state).toBe(AgentFileState.Invalid)
    })

    it('names the field of a schema problem', () => {
      const result = parseAgentFile(renderTestAgentFile({ ...createTestAgent(), tools: 'Read' }))

      expect(result).toMatchObject({
        issues: [expect.objectContaining({ path: 'tools' })],
        state: AgentFileState.Invalid,
      })
    })

    it('reports a missing model as invalid', () => {
      const result = parseAgentFile(renderTestAgentFile({ ...createTestAgent(), model: undefined }))

      expect(result).toMatchObject({
        issues: [expect.objectContaining({ path: 'model' })],
        state: AgentFileState.Invalid,
      })
    })

    it.each([
      ['an unknown harness', 'codex'],
      ['a missing harness', undefined],
    ])('names the harnesses for %s', (_, harness) => {
      const result = parseAgentFile(renderTestAgentFile({ ...createTestAgent(), harness }))

      expect(result).toMatchObject({
        issues: [
          { message: 'Expected one of the harnesses: claude-code, opencode', path: 'harness' },
        ],
        state: AgentFileState.Invalid,
      })
    })

    it('reports a key the schema does not know as invalid', () => {
      const result = parseAgentFile(renderTestAgentFile({ ...createTestAgent(), stage: 'verify' }))
      expect(result.state).toBe(AgentFileState.Invalid)
    })

    it('reports a frontmatter that is not a mapping as invalid', () => {
      const result = parseAgentFile('---\n- a\n---\n')
      expect(result.state).toBe(AgentFileState.Invalid)
    })

    it('keeps the id of an invalid file whose frontmatter names one', () => {
      const agent = createTestAgent()

      const result = parseAgentFile(renderTestAgentFile({ ...agent, model: undefined }))

      expect(result).toMatchObject({ id: agent.id, state: AgentFileState.Invalid })
    })

    it('keeps no id for an invalid file whose frontmatter cannot be read', () => {
      const result = parseAgentFile('---\nid: [\n---\n')
      expect(result).not.toHaveProperty('id')
    })
  })
})
