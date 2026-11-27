import { describe, expect, it } from 'bun:test'
import { createTestAgent, createTestAgentFile, renderTestAgentFile } from './agent.fixtures'
import { createTestConfig } from './config.fixtures'
import { configSchema } from './config-schema'
import { resolveAgentFiles } from './resolve-agent-service'
import { AgentProblem, ResolveAgentFilesState } from './resolve-agent-service.types'

const createStagesFor = (...agents: (string | undefined)[]) =>
  configSchema.parse(
    createTestConfig({
      stages: agents.map((agent, position) => ({ agent, id: `stage-${position}`, label: 'Stage' })),
    })
  ).stages

describe('resolve-agent-service', () => {
  describe('resolveAgentFiles', () => {
    it('keys the text of each file a stage names by its file name', () => {
      const agent = createTestAgent()
      const agentFile = createTestAgentFile(agent)

      const result = resolveAgentFiles(createStagesFor(agent.id), [agentFile])

      expect(result).toEqual({
        agentFiles: { [agentFile.fileName]: agentFile.text },
        state: ResolveAgentFilesState.Resolved,
      })
    })

    it('pairs a file by the id in its frontmatter, not by its file name', () => {
      const agent = createTestAgent()
      const agentFile = { ...createTestAgentFile(agent), fileName: 'renamed.md' }

      const result = resolveAgentFiles(createStagesFor(agent.id), [agentFile])

      expect(result).toMatchObject({ agentFiles: { 'renamed.md': agentFile.text } })
    })

    it('takes a file once when two stages name the same agent', () => {
      const agent = createTestAgent()
      const agentFile = createTestAgentFile(agent)

      const result = resolveAgentFiles(createStagesFor(agent.id, agent.id), [agentFile])

      expect(result).toEqual({
        agentFiles: { [agentFile.fileName]: agentFile.text },
        state: ResolveAgentFilesState.Resolved,
      })
    })

    it('leaves out a file no stage names', () => {
      const result = resolveAgentFiles(createStagesFor(undefined), [createTestAgentFile()])
      expect(result).toEqual({ agentFiles: {}, state: ResolveAgentFilesState.Resolved })
    })

    it('leaves out an unreadable file no stage names', () => {
      const unreadableFile = { ...createTestAgentFile(), text: 'no frontmatter' }

      const result = resolveAgentFiles(createStagesFor(undefined), [unreadableFile])

      expect(result).toEqual({ agentFiles: {}, state: ResolveAgentFilesState.Resolved })
    })

    it('reports an agent no file holds as missing', () => {
      const { id } = createTestAgent()

      const result = resolveAgentFiles(createStagesFor(id), [])

      expect(result).toEqual({
        problems: [{ agent: id, problem: AgentProblem.Missing }],
        state: ResolveAgentFilesState.Unresolved,
      })
    })

    it('reports two files with one id as a duplicate, with both file names', () => {
      const agent = createTestAgent()
      const firstFile = { ...createTestAgentFile(agent), fileName: 'first.md' }
      const secondFile = { ...createTestAgentFile(agent), fileName: 'second.md' }

      const result = resolveAgentFiles(createStagesFor(agent.id), [firstFile, secondFile])

      expect(result).toEqual({
        problems: [
          {
            agent: agent.id,
            fileNames: ['first.md', 'second.md'],
            problem: AgentProblem.Duplicate,
          },
        ],
        state: ResolveAgentFilesState.Unresolved,
      })
    })

    it('reports a file that holds the agent but is not valid, and not the agent as missing', () => {
      const { id } = createTestAgent()
      const invalidFile = {
        ...createTestAgentFile(),
        fileName: 'broken.md',
        text: renderTestAgentFile({ id }),
      }

      const result = resolveAgentFiles(createStagesFor(id), [invalidFile])

      expect(result).toEqual({
        problems: [
          {
            agent: id,
            fileName: 'broken.md',
            issues: expect.any(Array),
            problem: AgentProblem.Invalid,
          },
        ],
        state: ResolveAgentFilesState.Unresolved,
      })
    })

    it('reports a file without a readable id beside the missing agent, since it may be the agent', () => {
      const { id } = createTestAgent()
      const unreadableFile = {
        ...createTestAgentFile(),
        fileName: 'broken.md',
        text: '---\nid: [\n---\n',
      }

      const result = resolveAgentFiles(createStagesFor(id), [unreadableFile])

      expect(result).toEqual({
        problems: [
          { agent: id, problem: AgentProblem.Missing },
          { fileName: 'broken.md', issues: expect.any(Array), problem: AgentProblem.Invalid },
        ],
        state: ResolveAgentFilesState.Unresolved,
      })
    })

    it('reports a missing agent when another agent resolves and a file without an id is invalid', () => {
      const agent = createTestAgent()
      const { id: missingId } = createTestAgent()
      const unreadableFile = {
        ...createTestAgentFile(),
        fileName: 'notes.md',
        text: 'no frontmatter',
      }

      const result = resolveAgentFiles(createStagesFor(agent.id, missingId), [
        createTestAgentFile(agent),
        unreadableFile,
      ])

      expect(result).toEqual({
        problems: [
          { agent: missingId, problem: AgentProblem.Missing },
          { fileName: 'notes.md', issues: expect.any(Array), problem: AgentProblem.Invalid },
        ],
        state: ResolveAgentFilesState.Unresolved,
      })
    })

    it('reports an invalid file with the id of a valid one as a duplicate, and as invalid', () => {
      const agent = createTestAgent()
      const validFile = { ...createTestAgentFile(agent), fileName: 'dev.md' }
      const invalidFile = {
        ...createTestAgentFile(),
        fileName: 'dev-copy.md',
        text: renderTestAgentFile({ id: agent.id }),
      }

      const result = resolveAgentFiles(createStagesFor(agent.id), [validFile, invalidFile])

      expect(result).toEqual({
        problems: [
          {
            agent: agent.id,
            fileNames: ['dev.md', 'dev-copy.md'],
            problem: AgentProblem.Duplicate,
          },
          {
            agent: agent.id,
            fileName: 'dev-copy.md',
            issues: expect.any(Array),
            problem: AgentProblem.Invalid,
          },
        ],
        state: ResolveAgentFilesState.Unresolved,
      })
    })

    it('reports the agent as missing when the invalid files hold other agents', () => {
      const { id } = createTestAgent()
      const { id: otherId } = createTestAgent()
      const invalidFile = {
        ...createTestAgentFile(),
        fileName: 'other.md',
        text: renderTestAgentFile({ id: otherId }),
      }

      const result = resolveAgentFiles(createStagesFor(id), [invalidFile])

      expect(result).toMatchObject({
        problems: [
          { agent: id, problem: AgentProblem.Missing },
          { agent: otherId, fileName: 'other.md', problem: AgentProblem.Invalid },
        ],
      })
    })
  })
})
