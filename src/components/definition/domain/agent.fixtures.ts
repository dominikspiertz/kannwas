import { faker } from '@faker-js/faker'
import { YAML } from 'bun'
import { resolveInstanceDir } from '../../../shared/utils'
import { AgentProviderId } from '../../agent'
import type { ReadableAgentFile } from './agent-file-client.types'
import type { Agent } from './agent-schema.types'

export const testSystemFileText = 'Report, do not write to the board.'

export const createTestAgent = (overrides: Partial<Agent> = {}): Agent => {
  const defaults: Agent = {
    id: faker.string.alpha({ casing: 'lower', length: 8 }),
    model: faker.helpers.arrayElement(['opus', 'sonnet', 'haiku']),
    name: faker.person.fullName(),
    provider: faker.helpers.arrayElement(Object.values(AgentProviderId)),
    tools: faker.helpers.arrayElements(['Read', 'Grep', 'Glob', 'Edit'], { max: 3, min: 1 }),
  }

  return { ...defaults, ...overrides }
}

export const renderTestAgentFile = (frontmatter: object, agentPrompt = '') =>
  `---\n${YAML.stringify(frontmatter)}\n---\n${agentPrompt}`

export const createTestAgentFile = (
  agent: Agent = createTestAgent(),
  agentPrompt = faker.lorem.paragraph()
): ReadableAgentFile => {
  const fileName = `${agent.id}.md`

  return {
    fileName,
    path: `${resolveInstanceDir('/project')}/agents/${fileName}`,
    text: renderTestAgentFile(agent, agentPrompt),
  }
}
