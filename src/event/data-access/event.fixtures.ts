import { faker } from '@faker-js/faker'
import type { Event } from '../../db/sqlite'
import { createId } from '../../shared/utils'

const kinds: Event['kind'][] = [
  'message',
  'thought',
  'tool_call',
  'tool_result',
  'plan',
  'report',
  'board_write',
  'note',
]

export const createTestEvent = (overrides: Partial<Event> = {}): Event => {
  const defaults: Event = {
    at: faker.date.recent().getTime(),
    id: createId(),
    kind: faker.helpers.arrayElement(kinds),
    payload: JSON.stringify({ note: faker.lorem.sentence() }),
    runId: createId(),
    seq: faker.number.int({ max: 20, min: 0 }),
  }

  return { ...defaults, ...overrides }
}
