import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { runAcpSession } from './acp-client'
import type { RunAcpSessionInput } from './acp-client.types'
import { AgentRunError } from './agent.errors'
import { createTestAgentProvider } from './agent.fixtures'
import type { AgentEvent } from './agent.types'
import { AgentRunProblem } from './agent.types'

describe('acp-client', () => {
  describe('runAcpSession', () => {
    let cwd: string
    let events: AgentEvent[]

    const testProvider = createTestAgentProvider({
      configOptions: [{ id: 'mode', value: 'default' }],
      // biome-ignore lint/style/useNamingConvention: the name of an environment variable
      createEnv: ({ tools }) => ({ FAKE_ENV: tools.join('+') }),
      createSessionMeta: ({ tools }) => ({ fake: { tools } }),
    })

    const run = (overrides: Partial<RunAcpSessionInput> = {}) =>
      runAcpSession({
        agent: { model: 'b', tools: ['Read'] },
        cwd,
        onEvent: event => events.push(event),
        prompts: ['hello'],
        provider: testProvider,
        signal: new AbortController().signal,
        ...overrides,
      })

    beforeEach(() => {
      cwd = createTempDir()
      events = []
    })

    afterEach(async () => {
      Reflect.deleteProperty(Bun.env, 'KANNWAS_SPEC_SECRET')
      await destroyTempDir(cwd)
    })

    it('ends the turn and says how it ended', async () => {
      const result = await run()
      expect(result).toMatchObject({ sessionId: 'fake-session', stopReason: 'end_turn' })
    })

    it('hands the prompt to the agent', async () => {
      const result = await run({ prompts: ['reverse the word'] })
      expect(result.message).toContain('prompt=reverse the word')
    })

    it('asks the follow-up in the same session when the first turn ends on its own', async () => {
      const result = await run({ prompts: ['work first', 'now report'] })
      expect(result.message).toContain('prompt=now report')
    })

    it('answers with the follow-up alone, not with the first turn', async () => {
      const result = await run({ prompts: ['work first', 'now report'] })
      expect(result.message).not.toContain('work first')
    })

    it('sends one prompt when there is no other', async () => {
      const result = await run({ prompts: ['work first'] })
      expect(result.message).toContain('prompt=work first')
    })

    it('sends no prompt when the signal aborted while the harness started', async () => {
      const result = await run({ signal: AbortSignal.abort() })
      expect(result).toMatchObject({ message: '', stopReason: 'cancelled' })
    })

    it('sets the model of the agent file and the options of the provider', async () => {
      const result = await run()
      expect(result.message).toContain('options={"mode":"default","model":"b"}')
    })

    it('sets an option the agent offers inside a group', async () => {
      const result = await run({
        provider: { ...testProvider, configOptions: [{ id: 'theme', value: 'dark' }] },
      })

      expect(result.message).toContain('"theme":"dark"')
    })

    it('hands the grants to the session in the spelling of the provider', async () => {
      const result = await run({ agent: { model: 'a', tools: ['Read', 'Write'] } })
      expect(result.message).toContain('meta={"fake":{"tools":["Read","Write"]}}')
    })

    it('hands the environment of the provider to the executable', async () => {
      const result = await run({ agent: { model: 'a', tools: ['Read', 'Write'] } })
      expect(result.message).toContain('env=Read+Write')
    })

    it('keeps the rest of the environment of the person from the executable', async () => {
      Bun.env.KANNWAS_SPEC_SECRET = 'leaked'

      const result = await run()

      expect(result.message).toContain('secret=undefined')
    })

    it('reports each thing the agent says and does as an event', async () => {
      await run()
      const sessionUpdates = events.map(({ sessionUpdate }) => sessionUpdate)

      expect(sessionUpdates).toEqual(['tool_call', 'agent_message_chunk'])
    })

    it('refuses a tool that was not granted', async () => {
      const result = await run({ prompts: ['ask'] })
      expect(result.message).toContain('outcome=reject_once')
    })

    it('reports a refused tool as an event, by the name the harness gave it, not by the title of the call', async () => {
      await run({ prompts: ['ask'] })

      expect(events).toContainEqual(
        expect.objectContaining({ sessionUpdate: 'tool_denied', tool: 'Bash' })
      )
    })

    it('reports a refused tool by the name of the call it reported before it asked', async () => {
      await run({ prompts: ['ask-named'] })

      expect(events).toContainEqual(
        expect.objectContaining({ sessionUpdate: 'tool_denied', tool: 'bash' })
      )
    })

    it('reports a refused tool by the title of the call when the harness gives no name', async () => {
      await run({ prompts: ['ask-untold'] })

      expect(events).toContainEqual(
        expect.objectContaining({ sessionUpdate: 'tool_denied', tool: 'bash' })
      )
    })

    it('cancels a request that has nothing to refuse it with', async () => {
      const result = await run({ prompts: ['ask-only'] })
      expect(result.message).toContain('outcome=cancelled')
    })

    it('cancels the turn when the signal aborts', async () => {
      const controller = new AbortController()

      const result = await run({
        onEvent: () => controller.abort(),
        prompts: ['hang'],
        signal: controller.signal,
      })

      expect(result.stopReason).toBe('cancelled')
    })

    it('refuses a model the provider does not offer and lists the ones it does', async () => {
      const runWithUnknownModel = run({ agent: { model: 'zzz', tools: [] } })

      await expect(runWithUnknownModel).rejects.toThrow(
        expect.objectContaining({
          agentRunFailure: expect.objectContaining({
            offered: ['a', 'b'],
            problem: AgentRunProblem.OptionUnavailable,
          }),
        })
      )
    })

    it('refuses an option that has no values to choose from', async () => {
      const runWithFlag = run({
        provider: { ...testProvider, configOptions: [{ id: 'flag', value: 'on' }] },
      })

      await expect(runWithFlag).rejects.toThrow(AgentRunError)
    })
  })
})
