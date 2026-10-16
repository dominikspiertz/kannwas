import { faker } from '@faker-js/faker'
import type { Lease } from '../../../db/sqlite'
import { createId } from '../../../shared/utils'

export const createTestLease = (overrides: Partial<Lease> = {}): Lease => {
  const defaults: Lease = {
    acquiredAt: faker.date.recent().getTime(),
    expiresAt: faker.date.soon().getTime(),
    lastHeartbeat: faker.date.recent().getTime(),
    pid: faker.number.int({ max: 99_999, min: 1000 }),
    runId: createId(),
    ticketId: createId(),
  }

  return { ...defaults, ...overrides }
}
