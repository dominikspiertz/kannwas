import { z } from 'zod'
import { RunOutcome } from '../../../../db'
import { convertDurationToMs, durationSchema, Separator } from '../../../../shared/utils'
import { StatsEventKind, StatsView } from '../../domain/stats.types'

/**
 * A flag value that looks like a number reaches the schema as a number, so each text flag takes it
 * back to text.
 */
const flagTextSchema = z.coerce.string()

export const statsCommandSchema = z
  .object({
    agent: flagTextSchema.optional(),
    all: z.boolean().default(false),
    definition: flagTextSchema.optional(),
    json: z.boolean().default(false),
    kind: z.enum(StatsEventKind).optional(),
    limit: z.coerce.number().int().positive().optional(),
    outcome: z.enum(RunOutcome).optional(),
    run: flagTextSchema.optional(),
    since: flagTextSchema.pipe(durationSchema).transform(convertDurationToMs).optional(),
    stage: flagTextSchema.optional(),
    ticket: flagTextSchema.optional(),
    view: z
      .enum(StatsView, {
        error: ({ input }) =>
          `Stats has no view "${input}". The views are: ${Object.values(StatsView).join(Separator.Comma)}.`,
      })
      .optional(),
  })
  .refine(({ all, since }) => !(all && since), {
    error: '--all and --since cannot be given together: --all has no time window.',
  })
  .refine(({ outcome, view }) => !outcome || view === StatsView.Runs, {
    error: '--outcome applies to the view runs only.',
  })
  .refine(({ kind, run, view }) => !(kind || run) || view === StatsView.Events, {
    error: '--kind and --run apply to the view events only.',
  })
  .refine(({ limit, view }) => !limit || !!view, {
    error: '--limit applies to the views runs and events only.',
  })
