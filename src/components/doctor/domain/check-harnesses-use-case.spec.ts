import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { YAML } from 'bun'
import type { FilePath } from '../../../shared/utils'
import { resolveAgentsDir, resolveInstanceDir } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import type { Config } from '../../definition'
import { createTestAgent, createTestAgentFile } from '../../definition/domain/agent.fixtures'
import { createTestConfig } from '../../definition/domain/config.fixtures'
import { HarnessId } from '../../harness'
import { checkHarnesses } from './check-harnesses-use-case'
import { harnessesNotChecked } from './describe-harnesses-service'
import { CheckState } from './doctor.types'

describe('check-harnesses-use-case', () => {
  let projectDir: FilePath

  const writeConfig = async (overrides: Partial<Config>) => {
    const config = createTestConfig(overrides)

    await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, YAML.stringify(config))
  }

  const giveStageAnAgent = async (harness: HarnessId, harnesses: Config['harnesses']) => {
    const agent = createTestAgent({ harness })
    const agentFile = createTestAgentFile(agent)

    await Bun.write(`${resolveAgentsDir(projectDir)}/${agentFile.fileName}`, agentFile.text)
    await writeConfig({
      harnesses,
      stages: [
        { agent: agent.id, id: 'to-do', label: 'To Do' },
        { id: 'done', label: 'Done', terminal: true },
      ],
    })
  }

  beforeEach(() => {
    projectDir = createTempDir()
    spyOn(Bun, 'which').mockReturnValue('/usr/bin/harness')
  })

  afterEach(async () => {
    await destroyTempDir(projectDir)
  })

  describe('checkHarnesses', () => {
    it('skips while the config does not load', async () => {
      const checkResult = await checkHarnesses({ projectDir })
      expect(checkResult).toBe(harnessesNotChecked)
    })

    it('is ok when the executable of the harness is on the PATH', async () => {
      await giveStageAnAgent(HarnessId.Opencode, [{ id: HarnessId.Opencode }])

      const checkResult = await checkHarnesses({ projectDir })

      expect(checkResult.state).toBe(CheckState.Ok)
    })

    it('fails when the executable of the harness is not on the PATH', async () => {
      await giveStageAnAgent(HarnessId.Opencode, [{ id: HarnessId.Opencode }])
      spyOn(Bun, 'which').mockReturnValueOnce(null)

      const checkResult = await checkHarnesses({ projectDir })

      expect(checkResult).toMatchObject({
        fix: 'Install "opencode" and put it on your PATH, for the agents on opencode.',
        state: CheckState.Failed,
      })
    })

    it('fails for a listed harness that is not installed while no stage runs an agent', async () => {
      await writeConfig({ harnesses: [{ id: HarnessId.Opencode }] })
      spyOn(Bun, 'which').mockReturnValueOnce(null)

      const checkResult = await checkHarnesses({ projectDir })

      expect(checkResult).toMatchObject({ state: CheckState.Failed })
    })

    it('is ok for a listed harness while no stage runs an agent', async () => {
      await writeConfig({ harnesses: [{ id: HarnessId.Opencode }] })

      const checkResult = await checkHarnesses({ projectDir })

      expect(checkResult.state).toBe(CheckState.Ok)
    })

    it('is ok for a listed harness no agent runs on', async () => {
      await giveStageAnAgent(HarnessId.Opencode, [
        { id: HarnessId.Opencode },
        { id: HarnessId.ClaudeCode },
      ])

      const checkResult = await checkHarnesses({ projectDir })

      expect(checkResult).toEqual({
        state: CheckState.Ok,
        summary: 'Every harness is installed (opencode, claude-code).',
      })
    })
  })
})
