import { faker } from '@faker-js/faker'
import type { BoardState } from '../../../db/sqlite'

export const createTestBoardState = (overrides: Partial<BoardState> = {}): BoardState => {
  const defaults: BoardState = {
    cursor: faker.string.alphanumeric({ casing: 'lower', length: 24 }),
    lastSyncAt: faker.date.recent().getTime(),
  }

  return { ...defaults, ...overrides }
}
