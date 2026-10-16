import slugify from '@sindresorhus/slugify'
import type { Config } from './config-schema.types'
import type { StageStatus } from './stage-service.types'

export const createStages = (statuses: StageStatus[]): Config['stages'] =>
  statuses.map((label, index) => ({
    id: slugify(label),
    label,
    ...(index === statuses.length - 1 && { terminal: true }),
  }))
