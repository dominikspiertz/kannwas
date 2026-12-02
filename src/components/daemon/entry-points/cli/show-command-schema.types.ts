import type { z } from 'zod'
import type { showCommandSchema } from './show-command-schema'

export type ShowCommandValues = z.output<typeof showCommandSchema>
