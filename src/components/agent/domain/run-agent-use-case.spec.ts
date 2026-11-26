import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { AgentRunError } from './agent.errors'
import { createTestAgentProvider } from './agent.fixtures'
import { AgentProviderId } from './agent.types'
import * as Registry from './registry-service'
import { runAgent } from './run-agent-use-case'
import type { RunAgentInput } from './run-agent-use-case.types'

const testProvider = createTestAgentProvider()
const { signal } = new AbortController()

describe('run-agent-use-case', () => {
  describe('runAgent', () => {
    let projectDir: string

    const agent: RunAgentInput['agent'] = {
      model: 'a',
      provider: AgentProviderId.Opencode,
      tools: ['read'],
    }

    beforeEach(() => {
      projectDir = createTempDir()
      spyOn(Registry, 'findProviderById').mockReturnValue(testProvider)
    })

    afterEach(async () => {
      await destroyTempDir(projectDir)
    })

    it('runs the agent on the harness its file names', async () => {
      const result = await runAgent({
        agent,
        onEvent: () => undefined,
        projectDir,
        prompts: ['hi'],
        signal,
      })

      expect(result).toMatchObject({
        message: expect.stringContaining('prompt=hi'),
        stopReason: 'end_turn',
      })
    })

    it('cancels the turn when the signal it was given aborts', async () => {
      const controller = new AbortController()

      const result = await runAgent({
        agent,
        onEvent: () => controller.abort(),
        projectDir,
        prompts: ['hang'],
        signal: controller.signal,
      })

      expect(result.stopReason).toBe('cancelled')
    })

    it('cancels the turn when the timeout of the agent file runs out', async () => {
      const result = await runAgent({
        agent: { ...agent, timeout: '300ms' },
        onEvent: () => undefined,
        projectDir,
        prompts: ['hang'],
        signal,
      })

      expect(result.stopReason).toBe('cancelled')
    })

    it('refuses a harness nobody knows and lists the known ones', async () => {
      spyOn(Registry, 'findProviderById').mockReturnValueOnce(undefined)

      const runUnknown = runAgent({
        agent,
        onEvent: () => undefined,
        projectDir,
        prompts: ['hi'],
        signal,
      })

      await expect(runUnknown).rejects.toThrow(AgentRunError)
    })
  })
})
