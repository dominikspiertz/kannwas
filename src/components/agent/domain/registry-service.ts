import { trailingParenthesesPattern } from '../../../shared/utils'
import type { AgentProvider } from './agent.types'
import { AgentProviderId } from './agent.types'

/**
 * The harnesses Kannwas can drive, one for each id of the fixed set. Both only restrict the tools to
 * the grants of the agent file; the rest of the harness stays as configured.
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
    // `tools` limits the built-in tools by name, `allowedTools` runs the grants without asking. An MCP
    // tool outside the grants still exists, and a call to it is refused. Skills are always there.
    createSessionMeta: ({ tools }) => ({
      claudeCode: {
        options: {
          allowedTools: [...tools, 'Skill'],
          tools: [
            ...new Set([
              ...tools.map(grant => grant.replace(trailingParenthesesPattern, '')),
              'Skill',
            ]),
          ],
        },
      },
    }),
    id: AgentProviderId.ClaudeCode,
    neededExecutables: ['claude'],
  },
  {
    args: ['acp'],
    command: 'opencode',
    // Denied unless granted, skills excepted. The build agent gets the same rules, so that a project
    // agent cannot replace them.
    createEnv: ({ tools }) => {
      const permission = {
        '*': 'deny',
        skill: 'allow',
        ...Object.fromEntries(tools.map(tool => [tool, 'allow'])),
      }

      return {
        OPENCODE_CONFIG_CONTENT: JSON.stringify({
          agent: { build: { permission } },
          default_agent: 'build',
          permission,
        }),
      }
    },
    id: AgentProviderId.Opencode,
  },
]

export const findProviderById = (id: AgentProvider['id']) =>
  providers.find(provider => provider.id === id)
