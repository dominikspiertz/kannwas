import { z } from 'zod'
import { jsonTextSchema } from '../../../shared/utils'

/**
 * The one field of an event payload that the view of a ticket shows for each kind it keeps.
 * Anything else in a payload is ignored.
 */
export const eventPayloadSchema = jsonTextSchema.pipe(
  z.object({
    // the judgment of a run
    reason: z.string().optional(),
    // a tool call, or the call of a refused tool
    title: z.string().optional(),
    // a refused tool
    tool: z.string().optional(),
  })
)
