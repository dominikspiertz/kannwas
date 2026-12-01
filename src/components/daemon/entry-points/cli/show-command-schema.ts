import { z } from 'zod'

/**
 * The flags of `kannwas show` as the parser hands them over. cac reads a switch as a boolean
 * always, so a value this refuses is a bug, not a typo.
 */
export const showOptionsSchema = z.object({
  json: z.boolean().default(false),
})
