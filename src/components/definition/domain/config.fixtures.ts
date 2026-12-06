import { faker } from '@faker-js/faker'
import { HarnessId } from '../../harness'
import { configVersion } from './config-schema'
import type { Config } from './config-schema.types'

export const createTestConfig = (overrides: Partial<Config> = {}): Config => {
  const defaults: Config = {
    board: { adapter: 'backlog-md', options: { dir: faker.system.directoryPath() } },
    harnesses: Object.values(HarnessId).map(id => ({ id })),
    stages: [
      { id: faker.string.alpha({ casing: 'lower', length: 8 }), label: faker.lorem.words(2) },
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
