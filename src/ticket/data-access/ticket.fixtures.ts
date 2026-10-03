import { faker } from '@faker-js/faker'
import type { Ticket } from '../../db/sqlite'
import { createId } from '../../shared/utils'

const statuses: Ticket['status'][] = [
  'none',
  'working',
  'awaiting_human',
  'blocked_external',
  'errored',
  'handed_off',
]

const stageIds = ['backlog', 'doing', 'test', 'style', 'verify', 'done']

const createAssignee = () => faker.helpers.arrayElement(['human', `agent-${faker.word.noun()}`])

export const createTestTicket = (overrides: Partial<Ticket> = {}): Ticket => {
  const stageId = faker.helpers.arrayElement(stageIds)

  const defaults: Ticket = {
    assignee: createAssignee(),
    boardAssignee: createAssignee(),
    boardFingerprint: faker.git.commitSha(),
    boardSeenAt: faker.date.recent().getTime(),
    boardStageId: stageId,
    branch: faker.git.branch(),
    createdAt: faker.date.past().getTime(),
    externalId: faker.string.alphanumeric({ casing: 'upper', length: 8 }),
    id: createId(),
    reworkCount: faker.number.int({ max: 3, min: 0 }),
    stageId,
    status: faker.helpers.arrayElement(statuses),
    updatedAt: faker.date.recent().getTime(),
  }

  return { ...defaults, ...overrides }
}
