import type {
  ClientContext,
  PromptResponse,
  SessionConfigOption,
  SessionUpdate,
  ToolCallId,
} from '@agentclientprotocol/sdk/unstable'
import { client, methods, ndJsonStream, PROTOCOL_VERSION } from '@agentclientprotocol/sdk/unstable'
import { appCommandName, appName, appVersion, Separator } from '../../../shared/utils'
import type {
  CreateSessionInput,
  PromptSessionInput,
  RunAcpSessionInput,
  RunAcpSessionResult,
  SetConfigOptionsInput,
  StartHarnessInput,
  TalkToHarnessInput,
} from './acp-client.types'
import { createHarnessEnv } from './environment-service'
import { findExecutables } from './executable-client'
import { ExecutableState } from './executable-client.types'
import { HarnessUnavailableError } from './harness.errors'
import { HarnessProblem } from './harness.types'
import { approvePermission, refusePermission } from './permission-service'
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
  { harnessId, offeredOptions, sessionId, settings }: SetConfigOptionsInput,
  context: ClientContext
) => {
  for (const { id, value } of settings) {
    const offeredValues = offeredOptions
      .filter(option => option.id === id)
      .flatMap(listOfferedValues)

    if (!offeredValues.includes(value)) {
      throw new HarnessUnavailableError({
        configId: id,
        harnessId,
        offered: offeredValues,
        problem: HarnessProblem.OptionUnavailable,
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

/**
 * Opens the session and returns the prompts as it takes them, with the system prompt in the first
 * where the harness supports none.
 */
const createSession = async (
  context: ClientContext,
  { agent, harness, projectDir, prompts, systemPrompt }: CreateSessionInput
) => {
  const { agentCapabilities } = await context.request(methods.agent.initialize, {
    clientCapabilities: {},
    clientInfo: { name: appCommandName, title: appName, version: appVersion },
    protocolVersion: PROTOCOL_VERSION,
  })

  const isSystemPromptAppended =
    !!systemPrompt && !!agentCapabilities?.sessionCapabilities?.systemPrompt

  const [firstPrompt, ...laterPrompts] = prompts

  const { configOptions, sessionId } = await context.request(methods.agent.session.new, {
    // biome-ignore lint/style/useNamingConvention: ACP reserves the _meta key for extension
    _meta: harness.createSessionMeta?.(agent),
    cwd: projectDir,
    mcpServers: [],
    // Override would drop the harness's own prompt and tools, so append is the one mode sent.
    ...(isSystemPromptAppended && {
      systemPrompt: { content: [{ text: systemPrompt, type: 'text' }], mode: 'append' },
    }),
  })

  return {
    configOptions,
    prompts: isSystemPromptAppended
      ? prompts
      : [[systemPrompt, firstPrompt].filter(Boolean).join(Separator.BlankLine), ...laterPrompts],
    sessionId,
  }
}

const talkToHarness = async (
  context: ClientContext,
  { agent, harness, signal, startTurn, ...sessionInput }: TalkToHarnessInput
) => {
  const { configOptions: harnessOptions = [], id: harnessId } = harness
  const { configOptions, prompts, sessionId } = await createSession(context, {
    ...sessionInput,
    agent,
    harness,
  })

  await setConfigOptions(
    {
      harnessId,
      offeredOptions: configOptions ?? [],
      sessionId,
      settings: [...harnessOptions, { id: 'model', value: agent.model }],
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
 * Starts the process of a harness in the project folder, with its environment and the path of the
 * executable it drives, and reads and writes its standard output and input.
 */
const startHarness = ({ agent, harness, options, projectDir }: StartHarnessInput) => {
  const { args, command, createEnv } = harness
  const findExecutablesResult = findExecutables({ harness, options, projectDir })
  // requireHarness refuses a run whose executables are missing, so a driven executable that is gone
  // since is left to the harness to look up.
  const drivenExecutablePath =
    findExecutablesResult.state === ExecutableState.Found
      ? findExecutablesResult.drivenExecutablePath
      : undefined

  return Bun.spawn([command, ...args], {
    cwd: projectDir,
    env: createHarnessEnv({
      harnessEnv: createEnv?.({ ...agent, drivenExecutablePath }),
      options,
    }),
    stderr: 'ignore',
    stdin: 'pipe',
    stdout: 'pipe',
  })
}

/**
 * Starts a harness, talks ACP to it over its standard input and output for its
 * prompts in turn, and ends it again. The model and the grants of the agent file go into
 * the session, and the signal cancels the turn. A permission request is approved for a granted MCP
 * tool; any other is refused and reported as a `tool_denied` event.
 */
export const runAcpSession = async ({
  agent,
  onEvent,
  options,
  projectDir,
  prompts,
  harness,
  signal,
  systemPrompt,
}: RunAcpSessionInput): Promise<RunAcpSessionResult> => {
  const harnessProcess = startHarness({ agent, harness, options, projectDir })
  // A harness may name the tool only where it reports the call, before it asks for permission.
  const toolNames = new Map<ToolCallId, string>()
  let message = ''

  // The stdin of the harness is a sink with a buffer, not a web stream. Each message is flushed at
  // once, because the harness waits for it.
  const harnessInput = new WritableStream<Uint8Array>({
    write: chunk => {
      harnessProcess.stdin.write(chunk)
      harnessProcess.stdin.flush()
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
        const toolName = readToolName(params.toolCall) ?? toolNames.get(toolCallId)
        const approval = approvePermission({
          options: params.options,
          toolName,
          tools: agent.tools,
        })

        if (approval) {
          return approval
        }

        onEvent({ sessionUpdate: 'tool_denied', tool: toolName ?? title ?? toolCallId, toolCallId })

        return refusePermission(params)
      })
      .connectWith(ndJsonStream(harnessInput, harnessProcess.stdout), context =>
        talkToHarness(context, {
          agent,
          harness,
          projectDir,
          prompts,
          signal,
          startTurn: () => {
            message = ''
          },
          systemPrompt,
        })
      )

    return { ...talkToHarnessResult, message }
  } finally {
    harnessProcess.stdin.end()
    harnessProcess.kill()
  }
}
