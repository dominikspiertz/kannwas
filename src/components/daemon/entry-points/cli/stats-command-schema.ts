import { z } from 'zod'
import { convertDurationToMs, durationSchema } from '../../../../shared/utils'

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
    since: flagTextSchema.pipe(durationSchema).transform(convertDurationToMs).optional(),
    stage: flagTextSchema.optional(),
    ticket: flagTextSchema.optional(),
  })
  .refine(({ all, since }) => !(all && since), {
    error: '--all and --since cannot be given together: --all has no time window.',
  })
