import type { AgentProvider } from './agent.types'
import { AgentProviderId } from './agent.types'

/**
 * The harnesses Kannwas can drive, one for each id of the fixed set. Each entry names the program
 * to start, which talks ACP on its standard input and output and which the user has installed,
 * the session options to set before the prompt, and how the grants of an agent file reach it.
 */
export const providers: AgentProvider[] = [
  {
    args: [],
    command: 'claude-agent-acp',
    configOptions: [{ id: 'mode', value: 'default' }],
    createEnv: (): Record<string, string> => {
      const claudePath = Bun.which('claude')

      return claudePath ? { CLAUDE_CODE_EXECUTABLE: claudePath } : {}
    },
    createSessionMeta: ({ tools }) => ({ claudeCode: { options: { allowedTools: tools } } }),
    id: AgentProviderId.ClaudeCode,
    neededPrograms: ['claude'],
  },
  {
    args: ['acp'],
    command: 'opencode',
    createEnv: ({ tools }) => ({
      OPENCODE_CONFIG_CONTENT: JSON.stringify({
        permission: { '*': 'ask', ...Object.fromEntries(tools.map(tool => [tool, 'allow'])) },
      }),
    }),
    id: AgentProviderId.Opencode,
  },
]

export const findProviderById = (id: AgentProvider['id']) =>
  providers.find(provider => provider.id === id)
