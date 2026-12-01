import { z } from 'zod'

export const showOptionsSchema = z.object({
  json: z.boolean().default(false),
})
