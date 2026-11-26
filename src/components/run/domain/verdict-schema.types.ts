import type { z } from 'zod'
import type { verdictSchema } from './verdict-schema'

export type Verdict = z.output<typeof verdictSchema>
