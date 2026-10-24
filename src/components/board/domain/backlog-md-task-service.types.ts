import type { z } from 'zod'
import type { backlogMdTaskSchema } from './backlog-md-schema'
import type { BoardTicket } from './board.types'

export const BacklogMdTaskListState = {
  Invalid: 'invalid',
  Parsed: 'parsed',
} as const

export type BacklogMdTaskListState =
  (typeof BacklogMdTaskListState)[keyof typeof BacklogMdTaskListState]

export interface ParsedBacklogMdTaskList {
  tickets: BoardTicket[]
  state: typeof BacklogMdTaskListState.Parsed
}

export interface InvalidBacklogMdTaskList {
  message: string
  state: typeof BacklogMdTaskListState.Invalid
}

export type ParseBacklogMdTaskListResult = ParsedBacklogMdTaskList | InvalidBacklogMdTaskList

export type BacklogMdTask = z.output<typeof backlogMdTaskSchema>
