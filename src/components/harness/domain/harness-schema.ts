import { z } from 'zod'
import { HarnessId } from './harness.types'

/**
 * The options every harness takes for its environment: whether the whole environment of the daemon
 * goes to it, and settings of its own.
 */
const harnessEnvOptionsSchema = z.strictObject({
  env: z
    .record(z.string(), z.string())
    .optional()
    .describe(
      'Settings for the harness, set only for the runs of Kannwas: the name of a variable, then its value. A value here wins over the same variable from forwardEnv. The values are written in this file, so never put a secret here: a secret reaches the harness through forwardEnv. Absent means none.'
    ),
  forwardEnv: z
    .boolean()
    .optional()
    .describe(
      'true hands the harness the whole environment of the daemon, including any key or token in it, such as the login of a harness that is set up through environment variables. Absent means false: the harness gets only your home, your PATH, your locale and your proxy settings.'
    ),
})

const claudeCodeHarnessSchema = z.strictObject({
  id: z.enum([HarnessId.ClaudeCode]).describe('Claude Code, the harness by Anthropic.'),
  options: harnessEnvOptionsSchema
    .extend({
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
  options: harnessEnvOptionsSchema
    .optional()
    .describe('Settings of opencode. Absent means the defaults.'),
})

/**
 * One harness under harnesses in the config, told apart by its id.
 */
export const harnessSchema = z.discriminatedUnion('id', [
  claudeCodeHarnessSchema,
  opencodeHarnessSchema,
])
