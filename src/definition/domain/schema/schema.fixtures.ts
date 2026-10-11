import { faker } from '@faker-js/faker'
import { configVersion } from './schema'
import type { Config } from './schema.types'

export const createTestConfig = (overrides: Partial<Config> = {}): Config => {
  const defaults: Config = {
    board: { adapter: 'backlog-md', options: { dir: faker.system.directoryPath() } },
    stages: [
      { id: faker.string.alpha({ casing: 'lower', length: 8 }), label: faker.lorem.words(2) },
      {
        id: faker.string.alpha({ casing: 'lower', length: 8 }),
        label: faker.lorem.words(2),
        terminal: true,
      },
    ],
    version: configVersion,
  }

  return { ...defaults, ...overrides }
}
