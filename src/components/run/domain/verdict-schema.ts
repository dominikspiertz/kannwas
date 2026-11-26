import { z } from 'zod'
import { jsonTextSchema } from '../../../shared/utils'
import { VerdictKind } from './verdict.types'

/**
 * The block an agent ends its last message with. Keys it does not know are kept out of the result
 * and do not fail the block, so a later field never breaks an agent file that does not send it.
 */
export const verdictSchema = z
  .object({
    reason: z.string().min(1).describe('Why the ticket goes where it goes, in a sentence.'),
    report: z.string().min(1).describe('The handoff for the next reader.'),
    route_to: z.string().min(1).optional().describe('A configured stage, forward or back.'),
    verdict: z.enum(VerdictKind),
  })
  .transform(({ route_to: routeTo, ...verdict }) => ({ ...verdict, routeTo }))

export const verdictTextSchema = jsonTextSchema.pipe(verdictSchema)
