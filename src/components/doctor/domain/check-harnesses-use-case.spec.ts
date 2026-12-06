import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { YAML } from 'bun'
import type { FilePath } from '../../../shared/utils'
import { resolveAgentsDir, resolveInstanceDir } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import type { Config } from '../../definition'
import { createTestAgent, createTestAgentFile } from '../../definition/domain/agent.fixtures'
import { createTestConfig } from '../../definition/domain/config.fixtures'
import * as Harness from '../../harness'
import { HarnessId } from '../../harness'
import { checkHarnesses } from './check-harnesses-use-case'
import { harnessesNotChecked } from './describe-harnesses-service'
import { CheckState } from './doctor.types'

describe('check-harnesses-use-case', () => {
  let projectDir: FilePath
  let whichSpy: ReturnType<typeof spyOn<typeof Bun, 'which'>>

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
    whichSpy = spyOn(Bun, 'which').mockReturnValue('/usr/bin/harness')
  })

  afterEach(async () => {
    await destroyTempDir(projectDir)
  })

  describe('checkHarnesses', () => {
    it('skips while the config does not load', async () => {
      const result = await checkHarnesses({ projectDir })
      expect(result).toBe(harnessesNotChecked)
    })

    it('is ok when the executable of the harness is on the PATH', async () => {
      await giveStageAnAgent(HarnessId.Opencode, [{ id: HarnessId.Opencode }])

      const result = await checkHarnesses({ projectDir })

      expect(result.state).toBe(CheckState.Ok)
    })

    it('fails when the executable of the harness is not on the PATH', async () => {
      await giveStageAnAgent(HarnessId.Opencode, [{ id: HarnessId.Opencode }])
      whichSpy.mockReturnValueOnce(null)

      const result = await checkHarnesses({ projectDir })

      expect(result).toMatchObject({
        fix: 'Install "opencode" and put it on your PATH, for the agents on opencode.',
        state: CheckState.Failed,
      })
    })

    it('fails for a listed harness that is not installed while no stage runs an agent', async () => {
      await writeConfig({ harnesses: [{ id: HarnessId.Opencode }] })
      whichSpy.mockReturnValueOnce(null)

      const result = await checkHarnesses({ projectDir })

      expect(result).toMatchObject({ state: CheckState.Failed })
    })

    it('is ok for the binary of claude-code where an executable file is', async () => {
      await writeConfig({
        harnesses: [{ id: HarnessId.ClaudeCode, options: { binary: 'tools/claude' } }],
      })

      const result = await checkHarnesses({ projectDir })

      expect(result.state).toBe(CheckState.Ok)
    })

    it('looks the binary of claude-code up from the project folder', async () => {
      await writeConfig({
        harnesses: [{ id: HarnessId.ClaudeCode, options: { binary: 'tools/claude' } }],
      })

      await checkHarnesses({ projectDir })

      expect(whichSpy).toHaveBeenNthCalledWith(2, 'tools/claude', { cwd: projectDir })
    })

    it('fails for the binary of claude-code where no executable file is', async () => {
      await writeConfig({
        harnesses: [{ id: HarnessId.ClaudeCode, options: { binary: 'tools/claude' } }],
      })
      whichSpy.mockReturnValueOnce('/usr/bin/claude-agent-acp').mockReturnValueOnce(null)

      const result = await checkHarnesses({ projectDir })

      expect(result).toMatchObject({
        fix: 'Point options.binary of claude-code at the "claude" executable, which is not at "tools/claude".',
        state: CheckState.Failed,
      })
    })

    it('names only the first executable a harness lacks', async () => {
      await writeConfig({ harnesses: [{ id: HarnessId.ClaudeCode }] })
      whichSpy.mockReturnValueOnce(null)

      const result = await checkHarnesses({ projectDir })

      expect(result).toMatchObject({
        fix: 'Install "claude-agent-acp" and put it on your PATH, for the agents on claude-code.',
      })
    })

    it('looks for no executable of a harness the registry does not know', async () => {
      await writeConfig({ harnesses: [{ id: HarnessId.Opencode }] })
      // biome-ignore lint/security/noSecrets: the name of a spied function is not a secret
      spyOn(Harness, 'findHarnessById').mockReturnValueOnce(undefined)

      await checkHarnesses({ projectDir })

      expect(whichSpy).not.toHaveBeenCalled()
    })

    it('is ok for a listed harness while no stage runs an agent', async () => {
      await writeConfig({ harnesses: [{ id: HarnessId.Opencode }] })

      const result = await checkHarnesses({ projectDir })

      expect(result.state).toBe(CheckState.Ok)
    })

    it('is ok for a listed harness no agent runs on', async () => {
      await giveStageAnAgent(HarnessId.Opencode, [
        { id: HarnessId.Opencode },
        { id: HarnessId.ClaudeCode },
      ])

      const result = await checkHarnesses({ projectDir })

      expect(result).toEqual({
        state: CheckState.Ok,
        summary: 'Every harness is installed (opencode, claude-code).',
      })
    })
  })
})
