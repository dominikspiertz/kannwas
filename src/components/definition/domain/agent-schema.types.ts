import type { z } from 'zod'
import type { agentSchema } from './agent-schema'

export type Agent = z.input<typeof agentSchema>

export type ResolvedAgent = z.output<typeof agentSchema>
