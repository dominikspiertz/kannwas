import { faker } from '@faker-js/faker'
import type { BacklogMdTask } from './backlog-md-task-service.types'
import type { Board, BoardTicket, BoardTool, CreateTestBoardOptions } from './board.types'
import { BoardName, BoardSourceState } from './board.types'

export const createTestTool = (overrides: Partial<BoardTool> = {}): BoardTool => {
  const defaults: BoardTool = {
    executable: faker.string.alpha({ casing: 'lower', length: 10 }),
    minimumVersion: '1.48.0',
  }

  return { ...defaults, ...overrides }
}

export const createTestBoardTicket = (overrides: Partial<BoardTicket> = {}): BoardTicket => {
  const defaults: BoardTicket = {
    acceptanceCriteria: { checkedCount: 0, totalCount: 0 },
    assignees: [],
    id: `TASK-${faker.number.int({ max: 999, min: 1 })}`,
    labels: [],
    status: 'To Do',
    title: faker.lorem.words(),
  }

  return { ...defaults, ...overrides }
}

export const createTestBacklogMdTask = (overrides: Partial<BacklogMdTask> = {}): BacklogMdTask => {
  const defaults: BacklogMdTask = {
    acceptanceCriteriaCompleted: 0,
    acceptanceCriteriaCount: 0,
    assignees: [],
    id: `TASK-${faker.number.int({ max: 999, min: 1 })}`,
    labels: [],
    status: 'To Do',
    title: faker.lorem.words(),
  }

  return { ...defaults, ...overrides }
}

export const createTestBoard = ({
  name = BoardName.BacklogMd,
  source = { state: BoardSourceState.Found, statuses: ['To Do', 'In Progress', 'Done'] },
  tickets = [],
  tool,
}: CreateTestBoardOptions = {}): Board => ({
  inspectSource: async () => source,
  name,
  snapshot: async () => tickets,
  tool,
  updateTicket: async () => undefined,
})
