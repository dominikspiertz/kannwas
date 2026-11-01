import { describe, expect, it } from 'bun:test'
import { YAML } from 'bun'
import { createTestAgent } from './agent.fixtures'
import { AgentFileState, AgentWorkspace } from './agent.types'
import { parseAgentFile } from './parse-agent-service'

const renderAgentFile = (frontmatter: object, body = '') =>
  `---\n${YAML.stringify(frontmatter)}\n---\n${body}`

describe('parse-agent-service', () => {
  describe('parseAgentFile', () => {
    it('loads the agent and fills the workspace default', () => {
      const agent = createTestAgent()

      const result = parseAgentFile(renderAgentFile(agent))

      expect(result).toMatchObject({
        agent: { ...agent, workspace: AgentWorkspace.Repo },
        state: AgentFileState.Loaded,
      })
    })

    it('returns the text below the frontmatter verbatim as the body', () => {
      const body = '\nYou verify.\n\n---\nStill body.\n'

      const result = parseAgentFile(renderAgentFile(createTestAgent(), body))

      expect(result).toMatchObject({ body })
    })

    it('returns an empty body when nothing follows the frontmatter', () => {
      const result = parseAgentFile(renderAgentFile(createTestAgent()).trimEnd())

      expect(result).toMatchObject({ body: '' })
    })

    it('reads a file with Windows line endings', () => {
      const result = parseAgentFile(renderAgentFile(createTestAgent()).replaceAll('\n', '\r\n'))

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
            message: 'The file must start with a frontmatter block between two --- lines.',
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
      const result = parseAgentFile(renderAgentFile({ ...createTestAgent(), tools: 'Read' }))

      expect(result).toMatchObject({
        issues: [expect.objectContaining({ path: 'tools' })],
        state: AgentFileState.Invalid,
      })
    })

    it('reports a missing model as invalid', () => {
      const result = parseAgentFile(renderAgentFile({ ...createTestAgent(), model: undefined }))

      expect(result).toMatchObject({
        issues: [expect.objectContaining({ path: 'model' })],
        state: AgentFileState.Invalid,
      })
    })

    it('reports a key the schema does not know as invalid', () => {
      const result = parseAgentFile(renderAgentFile({ ...createTestAgent(), stage: 'verify' }))

      expect(result.state).toBe(AgentFileState.Invalid)
    })

    it('reports a frontmatter that is not a mapping as invalid', () => {
      const result = parseAgentFile('---\n- a\n---\n')

      expect(result.state).toBe(AgentFileState.Invalid)
    })
  })
})
