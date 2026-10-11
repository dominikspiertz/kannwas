import type { z } from 'zod'
import type { configSchema } from './schema'

export type Config = z.input<typeof configSchema>

export type ResolvedConfig = z.output<typeof configSchema>
