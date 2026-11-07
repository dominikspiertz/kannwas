import { describe, expect, it } from 'bun:test'
import { YAML } from 'bun'
import { systemFileName } from '../../../shared/utils'
import { createTestAgent, createTestAgentFile, testSystemFileText } from './agent.fixtures'
import { createTestConfig } from './config.fixtures'
import { findStageAgent } from './stage-agent-service'
import { StageAgentState } from './stage-agent-service.types'

const stageId = 'doing'

describe('stage-agent-service', () => {
  describe('findStageAgent', () => {
    const agent = createTestAgent()
    const agentFile = createTestAgentFile(agent, 'You implement.')
    const configFile = YAML.stringify(
      createTestConfig({
        stages: [
          { agent: agent.id, id: stageId, label: 'Doing' },
          { id: 'review', label: 'Review' },
        ],
      })
    )
    const definition = {
      agentFiles: { [agentFile.fileName]: agentFile.text, [systemFileName]: testSystemFileText },
      configFile,
    }

    it('finds the agent of a stage, with the agent prompt of its file and the config', () => {
      const result = findStageAgent(definition, stageId)

      expect(result).toMatchObject({
        agent: { id: agent.id },
        agentPrompt: 'You implement.',
        config: { stages: [{ id: stageId }, { id: 'review' }] },
        state: StageAgentState.Found,
      })
    })

    it('hands over the framework rules the definition holds', () => {
      const result = findStageAgent(definition, stageId)

      expect(result).toMatchObject({ systemPrompt: testSystemFileText })
    })

    it('has no framework rules for a definition adopted without them', () => {
      const { agentFiles: files } = definition
      const { [systemFileName]: _system, ...withoutSystemPrompt } = files

      const result = findStageAgent({ ...definition, agentFiles: withoutSystemPrompt }, stageId)

      expect(result).toMatchObject({ systemPrompt: undefined })
    })

    it('reports a stage the config does not have', () => {
      const result = findStageAgent(definition, 'nowhere')

      expect(result).toEqual({ state: StageAgentState.StageUnknown })
    })

    it('reports a stage that no agent works', () => {
      const result = findStageAgent(definition, 'review')

      expect(result).toEqual({ state: StageAgentState.StageHasNoAgent })
    })

    it('names the agent whose file the definition does not hold', () => {
      const result = findStageAgent({ ...definition, agentFiles: {} }, stageId)

      expect(result).toEqual({ agentId: agent.id, state: StageAgentState.AgentFileMissing })
    })

    it('does not take a file that cannot be read for the agent', () => {
      const result = findStageAgent(
        { ...definition, agentFiles: { 'broken.md': 'no frontmatter' } },
        stageId
      )

      expect(result).toEqual({ agentId: agent.id, state: StageAgentState.AgentFileMissing })
    })

    it('reports a config that cannot be read', () => {
      const result = findStageAgent({ ...definition, configFile: 'stages: [' }, stageId)

      expect(result).toEqual({ state: StageAgentState.ConfigUnreadable })
    })
  })
})
