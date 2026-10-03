import { faker } from '@faker-js/faker'
import type { Command } from '../../db/sqlite'
import { createId } from '../../shared/utils'

const verbs: Command['verb'][] = ['poke', 'run', 'cancel', 'open_board', 'refresh', 'shutdown']

export const createTestCommand = (overrides: Partial<Command> = {}): Command => {
  const defaults: Command = {
    consumedAt: null,
    createdAt: faker.date.recent().getTime(),
    error: null,
    id: createId(),
    payload: null,
    ticketId: null,
    verb: faker.helpers.arrayElement(verbs),
  }

  return { ...defaults, ...overrides }
}
