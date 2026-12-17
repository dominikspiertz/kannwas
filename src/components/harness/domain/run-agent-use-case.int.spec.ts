import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { createTestHarness } from './harness.fixtures'
import { HarnessId } from './harness.types'
import * as Registry from './registry-service'
import { runAgent } from './run-agent-use-case'
import type { RunAgentInput } from './run-agent-use-case.types'

const { signal } = new AbortController()
const agent: RunAgentInput['agent'] = { harness: HarnessId.Opencode, model: 'a', tools: [] }

describe('run-agent-use-case', () => {
  describe('runAgent', () => {
    let projectDir: string

    const runWithHarnesses = async (harnesses: RunAgentInput['harnesses']) =>
      await runAgent({
        agent,
        harnesses,
        onEvent: () => undefined,
        projectDir,
        prompts: ['hi'],
        signal,
        systemPrompt: '',
      })

    beforeEach(() => {
      projectDir = createTempDir()
      Bun.env.KANNWAS_SPEC_SECRET = 'forwarded'
      // The harness is the test agent in a process of its own: a real harness calls a model.
      // biome-ignore lint/security/noSecrets: the name of a spied function is not a secret
      spyOn(Registry, 'findHarnessById').mockReturnValue(createTestHarness())
    })

    afterEach(async () => {
      Reflect.deleteProperty(Bun.env, 'KANNWAS_SPEC_SECRET')
      await destroyTempDir(projectDir)
    })

    it('keeps the environment of the daemon from the harness when the config does not forward it', async () => {
      const { message } = await runWithHarnesses([{ id: HarnessId.Opencode }])
      expect(message).toContain('secret=undefined')
    })

    it('hands the harness the environment of the daemon when forwardEnv of the config is true', async () => {
      const { message } = await runWithHarnesses([
        { id: HarnessId.Opencode, options: { forwardEnv: true } },
      ])

      expect(message).toContain('secret=forwarded')
    })

    it('hands the harness the env of the config', async () => {
      const { message } = await runWithHarnesses([
        // biome-ignore lint/style/useNamingConvention: the name of an environment variable
        { id: HarnessId.Opencode, options: { env: { KANNWAS_SPEC_SETTING: 'from-config' } } },
      ])

      expect(message).toContain('setting=from-config')
    })
  })
})
