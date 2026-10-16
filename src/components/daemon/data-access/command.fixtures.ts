import { faker } from '@faker-js/faker'
import type { Command } from '../../../db/sqlite'
import { CommandVerb } from '../../../db/sqlite'
import { createId } from '../../../shared/utils'

export const createTestCommand = (overrides: Partial<Command> = {}): Command => {
  const defaults: Command = {
    consumedAt: null,
    createdAt: faker.date.recent().getTime(),
    error: null,
    id: createId(),
    payload: null,
    ticketId: null,
    verb: faker.helpers.enumValue(CommandVerb),
  }

  return { ...defaults, ...overrides }
}
