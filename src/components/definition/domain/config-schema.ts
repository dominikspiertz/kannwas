import parseDuration from 'parse-duration'
import { z } from 'zod'

const stageIdPattern = /^[a-z0-9][a-z0-9-]*$/
const defaultMaxReworks = 3
const defaultMaxTurns = 200

/**
 * A bare number is milliseconds to parse-duration, and a negative one parses.
 */
const durationSchema = z
  .string()
  .refine(value => Number.isNaN(Number(value)), {
    error: ({ input }) => `"${input}" has no unit. Write 15m, 2h or 30s.`,
  })
  .refine(value => (parseDuration(value) ?? 0) > 0, {
    error: ({ input }) => `"${input}" is not a positive duration.`,
  })

const boardSchema = z
  .strictObject({
    adapter: z.string().min(1).describe('The front-end adapter to drive.'),
    options: z
      .record(z.string(), z.unknown())
      .optional()
      .describe('Settings owned by the adapter; the core does not read them.'),
  })
  .describe('The only place a front end is named.')

const daemonPolicySchema = z
  .strictObject({
    boardIdleTimeout: durationSchema
      .default('30m')
      .describe('Stop the board process after this long idle.'),
    definitionPollInterval: durationSchema
      .default('5s')
      .describe('How often to look for a changed config or agent file.'),
    tickInterval: durationSchema.default('1s').describe('How often the daemon reconciles.'),
  })
  .prefault({})
  .describe('How the supervisor itself behaves.')

const retentionPolicySchema = z
  .strictObject({
    events: durationSchema.default('30d').describe('How long events are kept.'),
    runs: durationSchema.default('180d').describe('How long runs are kept.'),
  })
  .prefault({})
  .describe('How long history is kept before it is pruned.')

const runPolicySchema = z
  .strictObject({
    idleTimeout: durationSchema
      .default('15m')
      .describe('How long a run may show no activity before it counts as stranded.'),
    maxConcurrent: z.int().min(1).default(2).describe('Runs allowed at once on this board.'),
    maxReworks: z
      .int()
      .min(0)
      .default(defaultMaxReworks)
      .describe('Reworks of one stage before a human is asked.'),
    maxTurns: z
      .int()
      .min(1)
      .default(defaultMaxTurns)
      .describe('Turn cap per run, where the provider supports one.'),
    timeout: durationSchema.default('2h').describe('Wall-clock cap per run.'),
  })
  .prefault({})
  .describe('Limits on a single run.')

const policySchema = z
  .strictObject({
    daemon: daemonPolicySchema,
    retention: retentionPolicySchema,
    runs: runPolicySchema,
  })
  .prefault({})
  .describe('Every number the daemon acts on.')

const providerSchema = z.strictObject({
  id: z.string().min(1).describe('The id of a built-in adapter.'),
  options: z
    .record(z.string(), z.unknown())
    .optional()
    .describe('Settings owned by the adapter; the core does not read them.'),
})

const repoSchema = z.strictObject({
  baseBranch: z.string().min(1).optional().describe('Detected from origin/HEAD when absent.'),
})

const stageSchema = z.strictObject({
  agent: z
    .string()
    .min(1)
    .optional()
    .describe('The agent file that runs here. Absent means a human stage.'),
  id: z.string().regex(stageIdPattern).describe('Internal and permanent. Never displayed.'),
  label: z.string().min(1).describe('The board column. Cosmetic.'),
  terminal: z.boolean().optional().describe('The ticket is finished here.'),
})

export const configVersion = 1

export const configSchema = z.strictObject({
  board: boardSchema,
  policy: policySchema,
  providers: z.array(providerSchema).optional(),
  repo: repoSchema.optional(),
  stages: z
    .array(stageSchema)
    .min(1)
    .refine(stages => new Set(stages.map(({ id }) => id)).size === stages.length, {
      error: 'Stage ids must be unique.',
    })
    .describe('The pipeline, in order. Forward is one step, backward is anywhere earlier.'),
  version: z.literal(configVersion).describe('The version of this file format.'),
})
