import { faker } from '@faker-js/faker'
import type { Agent } from './agent-schema.types'

export const createTestAgent = (overrides: Partial<Agent> = {}): Agent => {
  const defaults: Agent = {
    id: faker.string.alpha({ casing: 'lower', length: 8 }),
    model: faker.helpers.arrayElement(['opus', 'sonnet', 'haiku']),
    name: faker.person.fullName(),
    provider: faker.string.alpha({ casing: 'lower', length: 8 }),
    tools: faker.helpers.arrayElements(['Read', 'Grep', 'Glob', 'Edit'], { max: 3, min: 1 }),
  }

  return { ...defaults, ...overrides }
}
