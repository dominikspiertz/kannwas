import type {
  AgentContext,
  PromptResponse,
  RequestPermissionRequest,
  RequestPermissionResponse,
  SessionConfigOption,
} from '@agentclientprotocol/sdk/unstable'
import { agent, methods, ndJsonStream, PROTOCOL_VERSION } from '@agentclientprotocol/sdk/unstable'
import type { AskForToolInput } from './harness.fixtures.types'
import { ToolNaming } from './harness.fixtures.types'
import type { Harness } from './harness.types'
import { HarnessId } from './harness.types'

const sessionId = 'fake-session'
// Claude Code titles a call of Bash with the command line, not with the name of the tool.
const bashCommand = 'touch proof.txt'
const bashCallId = 'call-1'
// The test agent serves one session in a process of its own, so it keeps what it is told here.
const chosenOptions: Record<string, string> = {}
let sessionMeta: unknown
let sessionSystemPrompt: unknown
let cancelTurn: (() => void) | undefined

const configOptions: SessionConfigOption[] = [
  {
    currentValue: 'a',
    id: 'model',
    name: 'Model',
    options: [
      { name: 'A', value: 'a' },
      { name: 'B', value: 'b' },
    ],
    type: 'select',
  },
  {
    currentValue: 'auto',
    id: 'mode',
    name: 'Mode',
    options: [
      { name: 'Auto', value: 'auto' },
      { name: 'Default', value: 'default' },
    ],
    type: 'select',
  },
  {
    currentValue: 'light',
    id: 'theme',
    name: 'Theme',
    options: [{ group: 'themes', name: 'Themes', options: [{ name: 'Dark', value: 'dark' }] }],
    type: 'select',
  },
  { currentValue: true, id: 'flag', name: 'Flag', type: 'boolean' },
]

const say = async (client: AgentContext, text: string) => {
  await client.notify(methods.client.session.update, {
    sessionId,
    update: { content: { text, type: 'text' }, sessionUpdate: 'agent_message_chunk' },
  })
}

const askForTool = async (
  client: AgentContext,
  { options, toolName = 'Bash', toolNaming }: AskForToolInput
): Promise<void> => {
  // Claude Code reports the tool call before it asks (it does so for a granted tool whose call
  // is outside its pattern) and names the tool only there, beside a title that holds the command
  // line. opencode names it in the call it reports and titles the request with what the call is
  // for. Another harness titles the request with the tool.
  if (toolNaming === ToolNaming.Meta) {
    await client.notify(methods.client.session.update, {
      sessionId,
      update: {
        // biome-ignore lint/style/useNamingConvention: ACP reserves the _meta key for extension
        _meta: { claudeCode: { toolName } },
        sessionUpdate: 'tool_call',
        status: 'pending',
        title: bashCommand,
        toolCallId: bashCallId,
      },
    })
  }

  if (toolNaming === ToolNaming.Name) {
    await client.notify(methods.client.session.update, {
      sessionId,
      update: {
        name: 'bash',
        sessionUpdate: 'tool_call',
        status: 'pending',
        title: 'bash',
        toolCallId: bashCallId,
      },
    })
  }

  const { outcome } = await client.request<RequestPermissionResponse, RequestPermissionRequest>(
    methods.client.session.requestPermission,
    {
      options: options.map(({ kind }) => ({ kind, name: kind, optionId: kind })),
      sessionId,
      toolCall: {
        title: toolNaming === ToolNaming.None ? toolName : bashCommand,
        toolCallId: bashCallId,
      },
    }
  )

  await say(
    client,
    `outcome=${outcome.outcome === 'selected' ? outcome.optionId : outcome.outcome}`
  )
}

const readToolNaming = (text: string) => {
  if (text.includes('untold')) {
    return ToolNaming.None
  }

  return text.includes('ask-named') ? ToolNaming.Name : ToolNaming.Meta
}

const takeTurn = async (client: AgentContext, text: string): Promise<PromptResponse> => {
  await client.notify(methods.client.session.update, {
    sessionId,
    update: {
      sessionUpdate: 'tool_call',
      status: 'pending',
      title: 'Read File',
      toolCallId: 'call-0',
    },
  })

  if (text.includes('hang')) {
    await new Promise<void>(resolve => {
      cancelTurn = resolve
    })

    return { stopReason: 'cancelled' }
  }

  await say(
    client,
    `prompt=${text} options=${JSON.stringify(chosenOptions)} meta=${JSON.stringify(sessionMeta)} system=${JSON.stringify(sessionSystemPrompt)} env=${Bun.env.FAKE_ENV} secret=${Bun.env.KANNWAS_SPEC_SECRET} setting=${Bun.env.KANNWAS_SPEC_SETTING} `
  )

  if (text.includes('ask-only')) {
    await askForTool(client, { options: [{ kind: 'allow_once' }], toolNaming: ToolNaming.Meta })

    return { stopReason: 'end_turn' }
  }

  if (text.includes('ask-mcp')) {
    await askForTool(client, {
      options: [{ kind: 'allow_always' }, { kind: 'allow_once' }, { kind: 'reject_once' }],
      toolName: 'mcp__jira__get_issue',
      toolNaming: readToolNaming(text),
    })

    return { stopReason: 'end_turn' }
  }

  if (text.includes('ask')) {
    await askForTool(client, {
      options: [{ kind: 'allow_once' }, { kind: 'reject_once' }],
      toolNaming: readToolNaming(text),
    })
  }

  return { stopReason: 'end_turn' }
}

/**
 * A harness that starts the test agent below, which calls no model.
 */
export const createTestHarness = (overrides: Partial<Harness> = {}): Harness => {
  const defaults: Harness = {
    args: ['-e', `import { serveTestAgent } from '${import.meta.path}'; serveTestAgent()`],
    command: 'bun',
    id: HarnessId.Opencode,
  }

  return { ...defaults, ...overrides }
}

/**
 * Serves an ACP agent on the standard input and output of this process, the real thing at the other
 * end of the pipe for a spec. What the prompt says picks what it does:
 * ask asks for permission to run Bash with a refusal on offer and names the tool as Claude Code
 * does, ask-named names it as opencode does, ask-untold asks the same without naming it, ask-only
 * asks with nothing to refuse it with, ask-mcp asks for the MCP tool mcp__jira__get_issue,
 * ask-mcp-untold asks the same with the tool only in the title,
 * and hang reports a tool call and waits to be cancelled.
 */
export const serveTestAgent = () => {
  agent({ name: 'test-agent' })
    .onRequest('initialize', () => ({
      // Where the spec sets the variable, the system prompt is advertised as claude-agent-acp does.
      agentCapabilities: Bun.env.KANNWAS_SPEC_SYSTEM_PROMPT
        ? { sessionCapabilities: { systemPrompt: { mode: { override: {} } } } }
        : {},
      protocolVersion: PROTOCOL_VERSION,
    }))
    .onRequest('session/new', ({ params }) => {
      sessionMeta = params._meta
      sessionSystemPrompt = params.systemPrompt

      return { configOptions, sessionId }
    })
    .onRequest('session/set_config_option', ({ params }) => {
      chosenOptions[params.configId] = `${'value' in params ? params.value : ''}`

      return { configOptions }
    })
    .onRequest('session/prompt', ({ client, params }) =>
      takeTurn(client, params.prompt.map(block => ('text' in block ? block.text : '')).join(''))
    )
    .onNotification('session/cancel', () => cancelTurn?.())
    .connect(
      ndJsonStream(
        new WritableStream<Uint8Array>({
          write: chunk => {
            process.stdout.write(chunk)
          },
        }),
        Bun.stdin.stream()
      )
    )
}
