import type { Config } from './config-schema.types'

export type Stage = Config['stages'][number]

export type StageStatus = Stage['label']
