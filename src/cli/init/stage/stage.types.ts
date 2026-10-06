import type { Config } from '../../../definition'

export type Stage = Config['stages'][number]

export type StageStatus = Stage['label']
