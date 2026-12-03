import { describe, expect, it } from 'bun:test'
import { foreignValue } from '../../../shared/utils/testing/foreign-value'
import { AgentProblem, AgentsState } from '../../definition'
import { createTestAgent } from '../../definition/domain/agent.fixtures'
import { agentSchema } from '../../definition/domain/agent-schema'
import { agentFilesNotChecked, describeAgentFiles } from './describe-agent-files-service'
import { CheckState } from './doctor.types'

describe('describe-agent-files-service', () => {
  describe('describeAgentFiles', () => {
    it('skips while the config does not load', () => {
      const checkResult = describeAgentFiles({ state: AgentsState.ConfigUnusable })
      expect(checkResult).toBe(agentFilesNotChecked)
    })

    it('is ok when every agent a stage names has a file', () => {
      const checkResult = describeAgentFiles({
        agents: [agentSchema.parse(createTestAgent())],
        state: AgentsState.Resolved,
      })

      expect(checkResult).toMatchObject({ state: CheckState.Ok })
    })

    it('is ok and says so when no stage names an agent', () => {
      const checkResult = describeAgentFiles({ agents: [], state: AgentsState.Resolved })
      expect(checkResult).toEqual({ state: CheckState.Ok, summary: 'No stage names an agent.' })
    })

    it('fails and lists each problem as the fix', () => {
      const checkResult = describeAgentFiles({
        problems: [
          { agent: 'dev', problem: AgentProblem.Missing },
          { agent: 'qa', fileNames: ['a.md', 'b.md'], problem: AgentProblem.Duplicate },
        ],
        state: AgentsState.Unresolved,
      })

      expect(checkResult).toMatchInlineSnapshot(`
        {
          "fix": 
        "agent dev has no file with that id
        agent qa is in several files (a.md, b.md)"
        ,
          "state": "failed",
          "summary": "The agent files cannot be used.",
        }
      `)
    })

    it('hands back a value outside the known set unchanged', () => {
      const foreignInput = { state: foreignValue } as never

      const foreignResult = describeAgentFiles(foreignInput)

      expect(foreignResult).toBe(foreignInput)
    })
  })
})
