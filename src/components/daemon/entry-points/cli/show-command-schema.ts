import { z } from 'zod'
import { ticketCommandSchema } from './ticket-command-schema'

export const showCommandSchema = ticketCommandSchema.extend({
  json: z.boolean().default(false),
})
