import { faker } from '@faker-js/faker'
import type { Event } from '../../../db/sqlite'
import { EventKind } from '../../../db/sqlite'
import { createId } from '../../../shared/utils'
import type { EventListing } from './event-repository.types'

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

export const createTestEventListing = (overrides: Partial<EventListing> = {}): EventListing => {
  const { at, kind, payload, runId } = createTestEvent()

  const defaults: EventListing = {
    agent: faker.word.noun(),
    at,
    kind,
    payload,
    runId,
    stageId: faker.helpers.arrayElement(['backlog', 'doing', 'review', 'done']),
    ticketExternalId: faker.string.alphanumeric({ casing: 'upper', length: 8 }),
  }

  return { ...defaults, ...overrides }
}
