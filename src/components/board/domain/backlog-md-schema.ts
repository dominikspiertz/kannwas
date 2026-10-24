import { z } from 'zod'
import { jsonTextSchema, yamlTextSchema } from '../../../shared/utils'

export const backlogMdTaskSchema = z.object({
  acceptanceCriteriaCompleted: z.int().nonnegative(),
  acceptanceCriteriaCount: z.int().nonnegative(),
  assignees: z.array(z.string()),
  id: z.string().min(1),
  labels: z.array(z.string()),
  status: z.string().min(1),
  title: z.string().min(1),
})

export const backlogMdConfigSchema = z.looseObject({
  statuses: z.array(z.string().min(1)).min(1),
})

export const backlogMdConfigTextSchema = yamlTextSchema.pipe(backlogMdConfigSchema)

/**
 * What `backlog task list --json` prints. `schemaVersion` is Backlog.md's promise about the shape.
 */
export const backlogMdTaskListSchema = z.looseObject({
  kind: z.literal('task-list'),
  schemaVersion: z.literal(1),
  tasks: z.array(backlogMdTaskSchema),
})

export const backlogMdTaskListTextSchema = jsonTextSchema.pipe(backlogMdTaskListSchema)
