import { trailingParenthesesPattern } from '../../../shared/utils'
import type { Harness } from './harness.types'
import { HarnessId } from './harness.types'

/**
 * The harnesses Kannwas can drive, one for each id of the fixed set. Both only restrict the tools to
 * the grants of the agent file; the rest of the harness stays as configured.
 */
export const harnesses: Harness[] = [
  {
    args: [],
    command: 'claude-agent-acp',
    configOptions: [{ id: 'mode', value: 'default' }],
    createEnv: ({ drivenExecutablePath }): Record<string, string> =>
      drivenExecutablePath ? { CLAUDE_CODE_EXECUTABLE: drivenExecutablePath } : {},
    // `tools` limits the built-in tools by name, `allowedTools` runs the granted ones without asking.
    // The ask rule sends each MCP call to Kannwas, which answers it by the grants; no person is asked.
    // Skills are always there.
    createSessionMeta: ({ tools }) => ({
      claudeCode: {
        options: {
          allowedTools: [...tools, 'Skill'],
          settings: { permissions: { ask: ['mcp__*'] } },
          tools: [
            ...new Set([
              ...tools.map(grant => grant.replace(trailingParenthesesPattern, '')),
              'Skill',
            ]),
          ],
        },
      },
    }),
    drivenExecutable: 'claude',
    id: HarnessId.ClaudeCode,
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
    id: HarnessId.Opencode,
  },
]

export const findHarnessById = (id: Harness['id']) => harnesses.find(harness => harness.id === id)
