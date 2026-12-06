import { z } from 'zod'
import { durationSchema, lowercaseSlugPattern } from '../../../shared/utils'
import { HarnessId } from '../../agent'

const defaultMaxFailures = 3
const defaultMaxReworks = 3
const defaultMaxTurns = 200

const boardSchema = z
  .strictObject({
    adapter: z
      .string()
      .min(1)
      .describe('The kind of board that holds the tickets, such as backlog-md.'),
    options: z
      .record(z.string(), z.unknown())
      .optional()
      .describe(
        'Settings of the board, such as where its files are. Each kind of board takes its own.'
      ),
  })
  .describe('The board the tickets live on.')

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
    maxFailures: z
      .int()
      .min(1)
      .default(defaultMaxFailures)
      .describe(
        'Failed runs of one ticket in a row before it stalls, whatever their kinds. Two failures of the same kind stall it sooner.'
      ),
    maxReworks: z
      .int()
      .min(0)
      .default(defaultMaxReworks)
      .describe('Reworks of one stage before a human is asked.'),
    maxTurns: z
      .int()
      .min(1)
      .default(defaultMaxTurns)
      .describe('Turn cap per run, where the harness supports one.'),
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

const harnessSchema = z.discriminatedUnion('id', [
  z.strictObject({
    id: z.enum([HarnessId.ClaudeCode]).describe('Claude Code, the harness by Anthropic.'),
  }),
  z.strictObject({
    id: z
      .enum([HarnessId.Opencode])
      .describe('opencode, the open-source harness that runs the models of many vendors.'),
  }),
])

const repoSchema = z.strictObject({
  baseBranch: z.string().min(1).optional().describe('Detected from origin/HEAD when absent.'),
})

const stageSchema = z.strictObject({
  agent: z
    .string()
    .min(1)
    .optional()
    .describe('The agent file that runs here. Absent means a human stage.'),
  id: z.string().regex(lowercaseSlugPattern).describe('Internal and permanent. Never displayed.'),
  label: z.string().min(1).describe('The board column. Cosmetic.'),
  terminal: z.boolean().optional().describe('The ticket is finished here.'),
})

export const configVersion = 1

export const configSchema = z.strictObject({
  board: boardSchema,
  harnesses: z
    .array(harnessSchema)
    .min(1, 'List at least one harness: Kannwas has no harness to run without one.')
    .superRefine((harnesses, context) => {
      const duplicateId = harnesses
        .map(({ id }) => id)
        .find((id, index, ids) => ids.indexOf(id) !== index)

      if (duplicateId) {
        context.addIssue({
          code: 'custom',
          message: `The harness "${duplicateId}" is listed more than once. List each harness once.`,
        })
      }
    })
    .describe('The harnesses the agents run on, one entry each.'),
  policy: policySchema,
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
