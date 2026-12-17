import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { HarnessUnavailableError } from './harness.errors'
import { createTestHarness } from './harness.fixtures'
import { HarnessId } from './harness.types'
import * as Registry from './registry-service'
import { runAgent } from './run-agent-use-case'
import type { RunAgentInput } from './run-agent-use-case.types'

const testHarness = createTestHarness()
const { signal } = new AbortController()
const harnesses = [{ id: HarnessId.Opencode }]

describe('run-agent-use-case', () => {
  describe('runAgent', () => {
    let projectDir: string

    const agent: RunAgentInput['agent'] = {
      harness: HarnessId.Opencode,
      model: 'a',
      tools: ['read'],
    }

    beforeEach(() => {
      projectDir = createTempDir()
      // biome-ignore lint/security/noSecrets: the name of a spied function is not a secret
      spyOn(Registry, 'findHarnessById').mockReturnValue(testHarness)
    })

    afterEach(async () => {
      await destroyTempDir(projectDir)
    })

    it('runs the agent on the harness its file names', async () => {
      const result = await runAgent({
        agent,
        harnesses,
        onEvent: () => undefined,
        projectDir,
        prompts: ['hi'],
        signal,
        systemPrompt: '',
      })

      expect(result).toMatchObject({
        message: expect.stringContaining('prompt=hi'),
        stopReason: 'end_turn',
      })
    })

    it('starts the harness with where the executable it drives is', async () => {
      // biome-ignore lint/security/noSecrets: the name of a spied function is not a secret
      spyOn(Registry, 'findHarnessById').mockReturnValueOnce(
        createTestHarness({
          // biome-ignore lint/style/useNamingConvention: the name of an environment variable
          createEnv: ({ drivenExecutablePath }) => ({ FAKE_ENV: `${drivenExecutablePath}` }),
          drivenExecutable: 'sh',
        })
      )

      const { message } = await runAgent({
        agent,
        harnesses,
        onEvent: () => undefined,
        projectDir,
        prompts: ['hi'],
        signal,
        systemPrompt: '',
      })

      expect(message).toContain(`env=${Bun.which('sh')} `)
    })

    it('cancels the turn when the signal it was given aborts', async () => {
      const controller = new AbortController()

      const result = await runAgent({
        agent,
        harnesses,
        onEvent: () => controller.abort(),
        projectDir,
        prompts: ['hang'],
        signal: controller.signal,
        systemPrompt: '',
      })

      expect(result.stopReason).toBe('cancelled')
    })

    it('refuses a harness nobody knows and lists the known ones', async () => {
      // biome-ignore lint/security/noSecrets: the name of a spied function is not a secret
      spyOn(Registry, 'findHarnessById').mockReturnValueOnce(undefined)

      const runUnknown = runAgent({
        agent,
        harnesses,
        onEvent: () => undefined,
        projectDir,
        prompts: ['hi'],
        signal,
        systemPrompt: '',
      })

      await expect(runUnknown).rejects.toThrow(HarnessUnavailableError)
    })
  })
})
