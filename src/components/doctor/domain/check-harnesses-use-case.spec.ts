import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { YAML } from 'bun'
import type { FilePath } from '../../../shared/utils'
import { resolveAgentsDir, resolveInstanceDir } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { AgentProviderId } from '../../agent'
import { createTestAgent, createTestAgentFile } from '../../definition/domain/agent.fixtures'
import { createTestConfig } from '../../definition/domain/config.fixtures'
import { checkHarnesses } from './check-harnesses-use-case'
import { harnessesNotChecked } from './describe-harnesses-service'
import { CheckState } from './doctor.types'

describe('check-harnesses-use-case', () => {
  let projectDir: FilePath

  const giveStageAnAgent = async (provider: AgentProviderId) => {
    const agent = createTestAgent({ provider })
    const agentFile = createTestAgentFile(agent)
    const config = createTestConfig({
      stages: [
        { agent: agent.id, id: 'to-do', label: 'To Do' },
        { id: 'done', label: 'Done', terminal: true },
      ],
    })

    await Bun.write(`${resolveAgentsDir(projectDir)}/${agentFile.fileName}`, agentFile.text)
    await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, YAML.stringify(config))
  }

  beforeEach(() => {
    projectDir = createTempDir()
  })

  afterEach(async () => {
    await destroyTempDir(projectDir)
  })

  describe('checkHarnesses', () => {
    it('skips while the agent files do not resolve', async () => {
      const checkResult = await checkHarnesses({ projectDir })
      expect(checkResult).toBe(harnessesNotChecked)
    })

    it('is ok when the executable of the harness is on the PATH', async () => {
      await giveStageAnAgent(AgentProviderId.Opencode)
      spyOn(Bun, 'which').mockReturnValueOnce('/usr/bin/opencode')

      const checkResult = await checkHarnesses({ projectDir })

      expect(checkResult.state).toBe(CheckState.Ok)
    })

    it('fails when the executable of the harness is not on the PATH', async () => {
      await giveStageAnAgent(AgentProviderId.Opencode)
      spyOn(Bun, 'which').mockReturnValueOnce(null)

      const checkResult = await checkHarnesses({ projectDir })

      expect(checkResult).toMatchObject({
        fix: 'Install "opencode" and put it on your PATH, for the agents on opencode.',
        state: CheckState.Failed,
      })
    })
  })
})
