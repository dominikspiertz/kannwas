import { z } from 'zod'
import { yamlTextSchema } from '../../../shared/utils'

export const backlogMdConfigSchema = z.looseObject({
  statuses: z.array(z.string().min(1)).min(1),
})

export const backlogMdConfigTextSchema = yamlTextSchema.pipe(backlogMdConfigSchema)
