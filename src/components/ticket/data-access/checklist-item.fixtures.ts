import { faker } from '@faker-js/faker'
import type { ChecklistItem } from '../../../db/sqlite'
import { createId } from '../../../shared/utils'

export const createTestChecklistItem = (overrides: Partial<ChecklistItem> = {}): ChecklistItem => {
  const defaults: ChecklistItem = {
    externalId: faker.string.alphanumeric({ casing: 'upper', length: 8 }),
    id: createId(),
    label: faker.lorem.sentence(),
    ordinal: faker.number.int({ max: 10, min: 0 }),
    satisfiedAt: null,
    satisfiedByRun: null,
    ticketId: createId(),
  }

  return { ...defaults, ...overrides }
}
