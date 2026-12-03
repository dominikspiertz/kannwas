import type {
  ClientContext,
  PromptResponse,
  SessionConfigOption,
  SessionUpdate,
  ToolCallId,
} from '@agentclientprotocol/sdk'
import { client, methods, ndJsonStream, PROTOCOL_VERSION } from '@agentclientprotocol/sdk'
import { appCommandName, appName } from '../../../shared/utils'
import type {
  PromptSessionInput,
  RunAcpSessionInput,
  RunAcpSessionResult,
  SetConfigOptionsInput,
  TalkToHarnessInput,
} from './acp-client.types'
import { AgentRunError } from './agent.errors'
import { AgentRunProblem } from './agent.types'
import { createHarnessEnv } from './environment-service'
import { refusePermission } from './permission-service'
import { readToolName } from './tool-call-service'

const listOfferedValues = (option: SessionConfigOption) => {
  // Only a select option has values to choose from, so the union is narrowed before it is taken apart.
  if (option.type !== 'select') {
    return []
  }

  const { options } = option

  return options.flatMap(entry =>
    'options' in entry ? entry.options.map(({ value }) => value) : [entry.value]
  )
}

const setConfigOptions = async (
  { offeredOptions, provider, sessionId, settings }: SetConfigOptionsInput,
  context: ClientContext
) => {
  for (const { id, value } of settings) {
    const offeredValues = offeredOptions
      .filter(option => option.id === id)
      .flatMap(listOfferedValues)

    if (!offeredValues.includes(value)) {
      throw new AgentRunError({
        configId: id,
        offered: offeredValues,
        problem: AgentRunProblem.OptionUnavailable,
        provider,
        value,
      })
    }

    // Each option is set before the next, because an agent may offer one only after another.
    await context.request(methods.agent.session.setConfigOption, { configId: id, sessionId, value })
  }
}

const promptSession = async (
  context: ClientContext,
  { sessionId, startTurn, text }: PromptSessionInput
) => {
  startTurn()

  const { stopReason } = await context.request(methods.agent.session.prompt, {
    prompt: [{ text, type: 'text' }],
    sessionId,
  })

  return stopReason
}

const talkToHarness = async (
  context: ClientContext,
  { agent, cwd, prompts, provider, signal, startTurn }: TalkToHarnessInput
) => {
  const { configOptions: providerOptions = [], createSessionMeta, id: providerId } = provider

  await context.request(methods.agent.initialize, {
    clientCapabilities: {},
    clientInfo: { name: appCommandName, title: appName },
    protocolVersion: PROTOCOL_VERSION,
  })

  const { configOptions, sessionId } = await context.request(methods.agent.session.new, {
    // biome-ignore lint/style/useNamingConvention: ACP reserves the _meta key for extension
    _meta: createSessionMeta?.(agent),
    cwd,
    mcpServers: [],
  })

  await setConfigOptions(
    {
      offeredOptions: configOptions ?? [],
      provider: providerId,
      sessionId,
      settings: [...providerOptions, { id: 'model', value: agent.model }],
    },
    context
  )

  const cancelTurn = () => context.notify(methods.agent.session.cancel, { sessionId })

  signal.addEventListener('abort', cancelTurn, { once: true })

  try {
    // A prompt is sent only after a turn that ended on its own, so the first one counts as sent
    // after one. The list holds at least one prompt, so the loop sets the stop reason.
    let stopReason: PromptResponse['stopReason'] = 'end_turn'

    for (const text of prompts) {
      if (stopReason !== 'end_turn') {
        break
      }

      // A stop that came while the harness was still starting has no turn to cancel, and the
      // listener above never sees a signal that fired before it was added.
      if (signal.aborted) {
        stopReason = 'cancelled'
        break
      }

      // The turns are sequential: each prompt waits for the answer to the one before it.
      stopReason = await promptSession(context, { sessionId, startTurn, text })
    }

    return { sessionId, stopReason }
  } finally {
    // A timeout can fire long after the turn has ended, when there is nobody left to cancel.
    signal.removeEventListener('abort', cancelTurn)
  }
}

const recordToolName = (toolNames: Map<ToolCallId, string>, update: SessionUpdate) => {
  if (update.sessionUpdate !== 'tool_call' && update.sessionUpdate !== 'tool_call_update') {
    return
  }

  const toolName = readToolName(update)

  if (toolName) {
    toolNames.set(update.toolCallId, toolName)
  }
}

/**
 * Starts the harness of a provider, talks ACP to it over its standard input and output for its
 * prompts in turn, and ends it again. The model and the grants of the agent file go into
 * the session, and the signal cancels the turn. A tool that still asks for permission is refused
 * and reported as a `tool_denied` event: Claude Code offers only the granted tools, so it asks for a granted
 * tool outside its pattern, and opencode asks for every tool that has no grant.
 */
export const runAcpSession = async ({
  agent,
  cwd,
  onEvent,
  prompts,
  provider,
  signal,
}: RunAcpSessionInput): Promise<RunAcpSessionResult> => {
  const { args, command, createEnv } = provider
  const harness = Bun.spawn([command, ...args], {
    cwd,
    env: createHarnessEnv(Bun.env, createEnv?.(agent)),
    stderr: 'ignore',
    stdin: 'pipe',
    stdout: 'pipe',
  })
  // A harness may name the tool only where it reports the call, before it asks for permission.
  const toolNames = new Map<ToolCallId, string>()
  let message = ''

  // The stdin of the harness is a sink with a buffer, not a web stream. Each message is flushed at
  // once, because the harness waits for it.
  const harnessInput = new WritableStream<Uint8Array>({
    write: chunk => {
      harness.stdin.write(chunk)
      harness.stdin.flush()
    },
  })

  try {
    const talkToHarnessResult = await client({ name: appCommandName })
      .onNotification(methods.client.session.update, ({ params: { update } }) => {
        if (update.sessionUpdate === 'agent_message_chunk' && update.content.type === 'text') {
          message += update.content.text
        }

        recordToolName(toolNames, update)
        onEvent(update)
      })
      .onRequest(methods.client.session.requestPermission, ({ params }) => {
        const { title, toolCallId } = params.toolCall
        const tool =
          readToolName(params.toolCall) ?? toolNames.get(toolCallId) ?? title ?? toolCallId

        onEvent({ sessionUpdate: 'tool_denied', tool, toolCallId })

        return refusePermission(params)
      })
      .connectWith(ndJsonStream(harnessInput, harness.stdout), context =>
        talkToHarness(context, {
          agent,
          cwd,
          prompts,
          provider,
          signal,
          startTurn: () => {
            message = ''
          },
        })
      )

    return { ...talkToHarnessResult, message }
  } finally {
    harness.stdin.end()
    harness.kill()
  }
}
