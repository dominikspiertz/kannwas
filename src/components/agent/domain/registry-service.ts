import type { AgentProvider } from './agent.types'
import { AgentProviderId } from './agent.types'

const grantPattern = /\(.*\)$/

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
    // The tool set is the grants without their patterns (`Bash(git status)` is the tool `Bash`), not
    // only the tools run without asking: Claude Code runs a read-only tool without asking, and
    // settings files could approve more. A tool outside the set does not exist for the model; a call
    // outside the pattern of a grant still asks. MCP servers of the settings files are left out,
    // because no grant names their tools. The hooks, the CLAUDE.md and the skills of the settings
    // files still reach the session.
    createSessionMeta: ({ tools }) => ({
      claudeCode: {
        options: {
          allowedTools: tools,
          strictMcpConfig: true,
          tools: [...new Set(tools.map(grant => grant.replace(grantPattern, '')))],
        },
      },
    }),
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
