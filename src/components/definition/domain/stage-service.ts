import slugify from '@sindresorhus/slugify'
import type { Config } from './config-schema.types'
import type { StageStatus } from './stage-service.types'

export const createStages = (statuses: StageStatus[]): Config['stages'] =>
  statuses.map(label => ({ id: slugify(label), label }))
