import { faker } from '@faker-js/faker'
import type { Event } from '../../../db/sqlite'
import { EventKind } from '../../../db/sqlite'
import { createId } from '../../../shared/utils'

export const createTestEvent = (overrides: Partial<Event> = {}): Event => {
  const defaults: Event = {
    at: faker.date.recent().getTime(),
    id: createId(),
    kind: faker.helpers.enumValue(EventKind),
    payload: JSON.stringify({ note: faker.lorem.sentence() }),
    runId: createId(),
    seq: faker.number.int({ max: 20, min: 0 }),
  }

  return { ...defaults, ...overrides }
}
