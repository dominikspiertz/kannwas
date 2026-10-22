import { faker } from '@faker-js/faker'
import type { Board, BoardTool, CreateTestBoardOptions } from './board.types'
import { BoardSourceState } from './board.types'

export const createTestTool = (overrides: Partial<BoardTool> = {}): BoardTool => {
  const defaults: BoardTool = {
    executable: faker.string.alpha({ casing: 'lower', length: 10 }),
    minimumVersion: '1.48.0',
  }

  return { ...defaults, ...overrides }
}

export const createTestBoard = ({
  name = 'test-board',
  source = { state: BoardSourceState.Found, statuses: ['To Do', 'In Progress', 'Done'] },
  tool,
}: CreateTestBoardOptions = {}): Board => ({
  inspectSource: async () => source,
  name,
  tool,
})
