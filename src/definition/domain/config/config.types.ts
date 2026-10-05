import type { z } from 'zod'
import type { configSchema } from './config'

export type Config = z.input<typeof configSchema>
