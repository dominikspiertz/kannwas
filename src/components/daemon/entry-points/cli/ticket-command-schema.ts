import { z } from 'zod'

export const ticketCommandSchema = z.object({
  ticket: z.string(),
})
