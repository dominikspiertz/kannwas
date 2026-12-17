import { describe, expect, it } from 'bun:test'
import {
  createTestAgent,
  createTestAgentFile,
  testProjectPrompt,
  testSystemPrompt,
} from './agent.fixtures'
import { createTestConfig } from './config.fixtures'
import { configSchema } from './config-schema'
import { findStageAgent } from './stage-agent-service'
import { StageAgentState } from './stage-agent-service.types'

const stageId = 'doing'

describe('stage-agent-service', () => {
  describe('findStageAgent', () => {
    const agent = createTestAgent()
    const agentFile = createTestAgentFile(agent, 'You implement.')
    const config = configSchema.parse(
      createTestConfig({
        stages: [
          { agent: agent.id, id: stageId, label: 'Doing' },
          { id: 'review', label: 'Review' },
        ],
      })
    )
    const definition = {
      agentFiles: { [agentFile.fileName]: agentFile.text },
      config,
      projectPrompt: testProjectPrompt,
      systemPrompt: testSystemPrompt,
    }

    it('finds the agent of a stage, with the agent prompt of its file', () => {
      const result = findStageAgent(definition, stageId)

      expect(result).toMatchObject({
        agent: { id: agent.id },
        agentPrompt: 'You implement.',
        state: StageAgentState.Found,
      })
    })

    it('hands over the system prompt the definition holds', () => {
      const result = findStageAgent(definition, stageId)
      expect(result).toMatchObject({ systemPrompt: testSystemPrompt })
    })

    it('hands over the project prompt the definition holds', () => {
      const result = findStageAgent(definition, stageId)
      expect(result).toMatchObject({ projectPrompt: testProjectPrompt })
    })

    it('has an empty system prompt for a definition adopted without one', () => {
      const result = findStageAgent({ ...definition, systemPrompt: '' }, stageId)
      expect(result).toMatchObject({ systemPrompt: '' })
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
  })
})
