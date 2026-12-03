import type { z } from 'zod'
import type { statsCommandSchema } from './stats-command-schema'

export type StatsCommandValues = z.output<typeof statsCommandSchema>
