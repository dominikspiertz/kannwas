import { z } from 'zod'
import { Separator } from '../../../shared/utils'
import { backlogMdTaskListTextSchema } from './backlog-md-schema'
import type { ParseBacklogMdTaskListResult } from './backlog-md-task-service.types'
import { BacklogMdTaskListState } from './backlog-md-task-service.types'

export const parseBacklogMdTaskList = (output: string): ParseBacklogMdTaskListResult => {
  const {
    data: taskList,
    error: taskListError,
    success: isTaskListValid,
  } = backlogMdTaskListTextSchema.safeParse(output)

  if (!isTaskListValid) {
    const issues = taskListError.issues.map(
      ({ message, path }) => `${z.core.toDotPath(path) || 'output'}: ${message}`
    )

    return { message: issues.join(Separator.Semicolon), state: BacklogMdTaskListState.Invalid }
  }

  return {
    state: BacklogMdTaskListState.Parsed,
    tickets: taskList.tasks.map(
      ({
        acceptanceCriteriaCompleted: checkedCount,
        acceptanceCriteriaCount: totalCount,
        ...task
      }) => ({
        ...task,
        acceptanceCriteria: { checkedCount, totalCount },
      })
    ),
  }
}
