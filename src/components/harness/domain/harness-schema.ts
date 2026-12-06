import { z } from 'zod'
import { HarnessId } from './harness.types'

const claudeCodeHarnessSchema = z.strictObject({
  id: z.enum([HarnessId.ClaudeCode]).describe('Claude Code, the harness by Anthropic.'),
  options: z
    .strictObject({
      binary: z
        .string()
        .trim()
        .min(1)
        .optional()
        .describe(
          'The claude executable that Claude Code drives. A path with a slash is taken from the project folder, or from the root when it starts with one, and must be an executable file. A name without a slash is looked up on your PATH. A ~ is not expanded. Absent means claude on your PATH.'
        ),
    })
    .optional()
    .describe('Settings of Claude Code. Absent means the defaults.'),
})

const opencodeHarnessSchema = z.strictObject({
  id: z
    .enum([HarnessId.Opencode])
    .describe('opencode, the open-source harness that runs the models of many vendors.'),
})

/**
 * One harness under harnesses in the config, told apart by its id.
 */
export const harnessSchema = z.discriminatedUnion('id', [
  claudeCodeHarnessSchema,
  opencodeHarnessSchema,
])
