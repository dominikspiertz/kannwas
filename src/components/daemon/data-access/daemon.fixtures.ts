import { faker } from '@faker-js/faker'
import type { Daemon } from '../../../db/sqlite'

export const createTestDaemon = (overrides: Partial<Daemon> = {}): Daemon => {
  const defaults: Daemon = {
    expiresAt: faker.date.soon().getTime(),
    id: 1,
    lastHeartbeat: faker.date.recent().getTime(),
    pid: faker.number.int({ max: 99_999, min: 1000 }),
    startedAt: faker.date.recent().getTime(),
  }

  return { ...defaults, ...overrides }
}
