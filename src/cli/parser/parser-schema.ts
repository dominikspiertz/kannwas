import { z } from 'zod'

/**
 * What a command that takes no arguments and no flags accepts.
 */
export const emptyCommandSchema = z.object({})
