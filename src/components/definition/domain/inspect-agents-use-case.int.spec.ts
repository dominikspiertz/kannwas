import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { YAML } from 'bun'
import type { FilePath } from '../../../shared/utils'
import { resolveAgentsDir, resolveInstanceDir } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { createTestAgent, createTestAgentFile } from './agent.fixtures'
import { agentSchema } from './agent-schema'
import { createTestConfig } from './config.fixtures'
import { inspectAgents } from './inspect-agents-use-case'
import { AgentsState } from './inspect-agents-use-case.types'
import { AgentProblem } from './resolve-agent-service.types'

describe('inspect-agents-use-case', () => {
  let projectDir: FilePath

  const agent = createTestAgent()

  const writeConfig = async (agentId?: string) => {
    const config = createTestConfig({
      stages: [
        { agent: agentId, id: 'to-do', label: 'To Do' },
        { id: 'done', label: 'Done', terminal: true },
      ],
    })

    await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, YAML.stringify(config))
  }

  const writeAgentFile = async (fileAgent = agent, text?: string) => {
    const agentFile = createTestAgentFile(fileAgent)

    await Bun.write(`${resolveAgentsDir(projectDir)}/${agentFile.fileName}`, text ?? agentFile.text)
  }

  beforeEach(() => {
    projectDir = createTempDir()
  })

  afterEach(async () => {
    await destroyTempDir(projectDir)
  })

  describe('inspectAgents', () => {
    it('cannot tell which agents the stages name while there is no config', async () => {
      const inspectAgentsResult = await inspectAgents(projectDir)
      expect(inspectAgentsResult).toEqual({ state: AgentsState.ConfigUnusable })
    })

    it('hands back the agent a stage names once its file is valid', async () => {
      await writeConfig(agent.id)
      await writeAgentFile()

      const inspectAgentsResult = await inspectAgents(projectDir)

      expect(inspectAgentsResult).toEqual({
        agents: [agentSchema.parse(agent)],
        state: AgentsState.Resolved,
      })
    })

    it('hands back no agent when no stage names one', async () => {
      await writeConfig()

      const inspectAgentsResult = await inspectAgents(projectDir)

      expect(inspectAgentsResult).toEqual({ agents: [], state: AgentsState.Resolved })
    })

    it('reports the agent a stage names that has no file', async () => {
      await writeConfig(agent.id)

      const inspectAgentsResult = await inspectAgents(projectDir)

      expect(inspectAgentsResult).toEqual({
        problems: [{ agent: agent.id, problem: AgentProblem.Missing }],
        state: AgentsState.Unresolved,
      })
    })

    it('reports the file of a stage agent that is not valid', async () => {
      await writeConfig(agent.id)
      await writeAgentFile(agent, 'no frontmatter')

      const inspectAgentsResult = await inspectAgents(projectDir)

      expect(inspectAgentsResult).toMatchObject({
        problems: [
          { agent: agent.id, problem: AgentProblem.Missing },
          { fileName: `${agent.id}.md`, problem: AgentProblem.Invalid },
        ],
        state: AgentsState.Unresolved,
      })
    })
  })
})
