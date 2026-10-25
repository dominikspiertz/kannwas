import { backlogMdBoard } from './backlog-md-client'
import type { Board } from './board.types'

export const listBoards = (): Board[] => [backlogMdBoard]

export const findBoardByName = (name: Board['name']) =>
  listBoards().find(board => board.name === name)
