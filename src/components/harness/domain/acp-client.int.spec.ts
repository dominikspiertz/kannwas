import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { runAcpSession } from './acp-client'
import type { RunAcpSessionInput } from './acp-client.types'
import { HarnessUnavailableError } from './harness.errors'
import { createTestHarness } from './harness.fixtures'
import type { AgentEvent } from './harness.types'
import { HarnessProblem } from './harness.types'

const systemPrompt = 'Report, do not write to the board.'
// biome-ignore lint/style/useNamingConvention: the name of an environment variable
const systemPromptOptions = { env: { KANNWAS_SPEC_SYSTEM_PROMPT: 'advertised' } }

describe('acp-client', () => {
  describe('runAcpSession', () => {
    let projectDir: string
    let events: AgentEvent[]

    const testHarness = createTestHarness({
      configOptions: [{ id: 'mode', value: 'default' }],
      // biome-ignore lint/style/useNamingConvention: the name of an environment variable
      createEnv: ({ tools }) => ({ FAKE_ENV: tools.join('+') }),
      createSessionMeta: ({ tools }) => ({ fake: { tools } }),
    })

    const runTestAcpSession = (overrides: Partial<RunAcpSessionInput> = {}) =>
      runAcpSession({
        agent: { model: 'b', tools: ['Read'] },
        harness: testHarness,
        onEvent: event => events.push(event),
        projectDir,
        prompts: ['hello'],
        signal: new AbortController().signal,
        systemPrompt: '',
        ...overrides,
      })

    beforeEach(() => {
      projectDir = createTempDir()
      events = []
    })

    afterEach(async () => {
      Reflect.deleteProperty(Bun.env, 'KANNWAS_SPEC_SECRET')
      await destroyTempDir(projectDir)
    })

    it('ends the turn and says how it ended', async () => {
      const result = await runTestAcpSession()
      expect(result).toMatchObject({ sessionId: 'fake-session', stopReason: 'end_turn' })
    })

    it('hands the prompt to the agent', async () => {
      const result = await runTestAcpSession({ prompts: ['reverse the word'] })
      expect(result.message).toContain('prompt=reverse the word')
    })

    it('asks the follow-up in the same session when the first turn ends on its own', async () => {
      const result = await runTestAcpSession({ prompts: ['work first', 'now report'] })
      expect(result.message).toContain('prompt=now report')
    })

    it('answers with the follow-up alone, not with the first turn', async () => {
      const result = await runTestAcpSession({ prompts: ['work first', 'now report'] })
      expect(result.message).not.toContain('work first')
    })

    it('sends one prompt when there is no other', async () => {
      const result = await runTestAcpSession({ prompts: ['work first'] })
      expect(result.message).toContain('prompt=work first')
    })

    it('sends no prompt when the signal aborted while the harness started', async () => {
      const result = await runTestAcpSession({ signal: AbortSignal.abort() })
      expect(result).toMatchObject({ message: '', stopReason: 'cancelled' })
    })

    it('appends the system prompt to that of a harness that supports a system prompt', async () => {
      const result = await runTestAcpSession({ options: systemPromptOptions, systemPrompt })

      expect(result.message).toContain(
        `system={"mode":"append","content":[{"text":"${systemPrompt}","type":"text"}]}`
      )
    })

    it('leaves the system prompt out of the first prompt for a harness that supports a system prompt', async () => {
      const result = await runTestAcpSession({ options: systemPromptOptions, systemPrompt })
      expect(result.message).toContain('prompt=hello options=')
    })

    it('sends no system prompt to a harness that supports none', async () => {
      const result = await runTestAcpSession({ systemPrompt })
      expect(result.message).toContain('system=undefined')
    })

    it('sends the system prompt ahead of the first prompt to a harness that supports none', async () => {
      const result = await runTestAcpSession({ systemPrompt })
      expect(result.message).toContain(`prompt=${systemPrompt}\n\nhello options=`)
    })

    it('sets the model of the agent file and the options of the harness', async () => {
      const result = await runTestAcpSession()
      expect(result.message).toContain('options={"mode":"default","model":"b"}')
    })

    it('sets an option the agent offers inside a group', async () => {
      const result = await runTestAcpSession({
        harness: { ...testHarness, configOptions: [{ id: 'theme', value: 'dark' }] },
      })

      expect(result.message).toContain('"theme":"dark"')
    })

    it('hands the grants to the session in the spelling of the harness', async () => {
      const result = await runTestAcpSession({ agent: { model: 'a', tools: ['Read', 'Write'] } })
      expect(result.message).toContain('meta={"fake":{"tools":["Read","Write"]}}')
    })

    it('hands the environment of the harness to the executable', async () => {
      const result = await runTestAcpSession({ agent: { model: 'a', tools: ['Read', 'Write'] } })
      expect(result.message).toContain('env=Read+Write')
    })

    it('keeps the rest of the environment of the person from the executable', async () => {
      Bun.env.KANNWAS_SPEC_SECRET = 'leaked'

      const result = await runTestAcpSession()

      expect(result.message).toContain('secret=undefined')
    })

    it('hands the whole environment of the daemon to the executable when forwardEnv is true', async () => {
      Bun.env.KANNWAS_SPEC_SECRET = 'forwarded'

      const result = await runTestAcpSession({ options: { forwardEnv: true } })

      expect(result.message).toContain('secret=forwarded')
    })

    it('hands the env of the harness options to the executable', async () => {
      const result = await runTestAcpSession({
        // biome-ignore lint/style/useNamingConvention: the name of an environment variable
        options: { env: { KANNWAS_SPEC_SETTING: 'from-config' } },
      })

      expect(result.message).toContain('setting=from-config')
    })

    it('lets the env of the harness options win over a forwarded variable', async () => {
      Bun.env.KANNWAS_SPEC_SECRET = 'forwarded'

      const result = await runTestAcpSession({
        // biome-ignore lint/style/useNamingConvention: the name of an environment variable
        options: { env: { KANNWAS_SPEC_SECRET: 'from-config' }, forwardEnv: true },
      })

      expect(result.message).toContain('secret=from-config')
    })

    it('lets the environment the harness sets win over the env of the harness options', async () => {
      // biome-ignore lint/style/useNamingConvention: the name of an environment variable
      const result = await runTestAcpSession({ options: { env: { FAKE_ENV: 'from-config' } } })
      expect(result.message).toContain('env=Read ')
    })

    it('hands the harness the path of the executable it drives, where options.binary points', async () => {
      const shPath = `${Bun.which('sh')}`

      const result = await runTestAcpSession({
        harness: createTestHarness({
          // biome-ignore lint/style/useNamingConvention: the name of an environment variable
          createEnv: ({ drivenExecutablePath }) => ({ FAKE_ENV: `${drivenExecutablePath}` }),
          drivenExecutable: 'claude',
        }),
        options: { binary: shPath },
      })

      expect(result.message).toContain(`env=${shPath} `)
    })

    it('leaves the executable to the harness when it is not found', async () => {
      const result = await runTestAcpSession({
        harness: createTestHarness({
          // biome-ignore lint/style/useNamingConvention: the name of an environment variable
          createEnv: ({ drivenExecutablePath }) => ({ FAKE_ENV: `${drivenExecutablePath}` }),
          drivenExecutable: 'kannwas-spec-missing-executable',
        }),
      })

      expect(result.message).toContain('env=undefined ')
    })

    it('reports each thing the agent says and does as an event', async () => {
      await runTestAcpSession()
      const sessionUpdates = events.map(({ sessionUpdate }) => sessionUpdate)

      expect(sessionUpdates).toEqual(['tool_call', 'agent_message_chunk'])
    })

    it('refuses a tool that was not granted', async () => {
      const result = await runTestAcpSession({ prompts: ['ask'] })
      expect(result.message).toContain('outcome=reject_once')
    })

    it('reports a refused tool as an event, by the name the harness gave it and the title of the call', async () => {
      await runTestAcpSession({ prompts: ['ask'] })

      expect(events).toContainEqual(
        expect.objectContaining({
          sessionUpdate: 'tool_denied',
          title: 'touch proof.txt',
          tool: 'Bash',
        })
      )
    })

    it('reports a refused tool by the name of the call it reported before it asked', async () => {
      await runTestAcpSession({ prompts: ['ask-named'] })

      expect(events).toContainEqual(
        expect.objectContaining({ sessionUpdate: 'tool_denied', tool: 'bash' })
      )
    })

    it('reports a refused tool by the title of the call when the harness gives no name', async () => {
      await runTestAcpSession({ prompts: ['ask-untold'] })

      expect(events).toContainEqual(
        expect.objectContaining({ sessionUpdate: 'tool_denied', tool: 'Bash' })
      )
    })

    it('cancels a request that has nothing to refuse it with', async () => {
      const result = await runTestAcpSession({ prompts: ['ask-only'] })
      expect(result.message).toContain('outcome=cancelled')
    })

    it('approves a granted MCP tool for this one request', async () => {
      const result = await runTestAcpSession({
        agent: { model: 'a', tools: ['mcp__jira'] },
        prompts: ['ask-mcp'],
      })

      expect(result.message).toContain('outcome=allow_once')
    })

    it('reports no refusal for a granted MCP tool', async () => {
      await runTestAcpSession({
        agent: { model: 'a', tools: ['mcp__jira'] },
        prompts: ['ask-mcp'],
      })

      expect(events).not.toContainEqual(expect.objectContaining({ sessionUpdate: 'tool_denied' }))
    })

    it('refuses a granted tool that is no MCP tool', async () => {
      const result = await runTestAcpSession({
        agent: { model: 'a', tools: ['Bash'] },
        prompts: ['ask'],
      })

      expect(result.message).toContain('outcome=reject_once')
    })

    it('does not approve a call by its title when the harness gives no name', async () => {
      const result = await runTestAcpSession({
        agent: { model: 'a', tools: ['mcp__jira'] },
        prompts: ['ask-mcp-untold'],
      })

      expect(result.message).toContain('outcome=reject_once')
    })

    it('cancels the turn when the signal aborts', async () => {
      const controller = new AbortController()

      const result = await runTestAcpSession({
        onEvent: () => controller.abort(),
        prompts: ['hang'],
        signal: controller.signal,
      })

      expect(result.stopReason).toBe('cancelled')
    })

    it('refuses a model the harness does not offer and lists the ones it does', async () => {
      const runWithUnknownModel = runTestAcpSession({ agent: { model: 'zzz', tools: [] } })

      await expect(runWithUnknownModel).rejects.toThrow(
        expect.objectContaining({
          unavailableHarness: expect.objectContaining({
            offered: ['a', 'b'],
            problem: HarnessProblem.OptionUnavailable,
          }),
        })
      )
    })

    it('refuses an option that has no values to choose from', async () => {
      const runWithFlag = runTestAcpSession({
        harness: { ...testHarness, configOptions: [{ id: 'flag', value: 'on' }] },
      })

      await expect(runWithFlag).rejects.toThrow(HarnessUnavailableError)
    })
  })
})
