import { faker } from '@faker-js/faker'
import type { Definition } from '../../../db/sqlite'
import { systemFileName } from '../../../shared/utils'

export const createTestDefinition = (overrides: Partial<Definition> = {}): Definition => {
  const defaults: Definition = {
    adoptedAt: faker.date.recent().getTime(),
    agentFiles: { [systemFileName]: faker.lorem.paragraph() },
    configFile: faker.lorem.paragraph(),
    firstSeenAt: faker.date.past().getTime(),
    hash: faker.string.hexadecimal({ casing: 'lower', length: 64, prefix: '' }),
  }

  return { ...defaults, ...overrides }
}
