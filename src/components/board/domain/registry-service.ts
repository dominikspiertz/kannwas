import { backlogMdBoard } from './backlog-md-client'
import type { Board } from './board.types'

export const listBoards = (): Board[] => [backlogMdBoard]
