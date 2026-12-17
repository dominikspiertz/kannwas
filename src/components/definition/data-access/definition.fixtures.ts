import { faker } from '@faker-js/faker'
import type { Definition } from '../../../db/sqlite'

export const createTestDefinition = (overrides: Partial<Definition> = {}): Definition => {
  const defaults: Definition = {
    adoptedAt: faker.date.recent().getTime(),
    agentFiles: { [`${faker.word.noun()}.md`]: faker.lorem.paragraph() },
    configFile: faker.lorem.paragraph(),
    firstSeenAt: faker.date.past().getTime(),
    hash: faker.string.hexadecimal({ casing: 'lower', length: 64, prefix: '' }),
    projectPrompt: faker.lorem.paragraph(),
    systemPrompt: faker.lorem.paragraph(),
  }

  return { ...defaults, ...overrides }
}
