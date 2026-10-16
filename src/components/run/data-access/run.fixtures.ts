import { faker } from '@faker-js/faker'
import type { Run } from '../../../db/sqlite'
import { createId } from '../../../shared/utils'

const stageIds = ['backlog', 'doing', 'test', 'style', 'verify', 'done']

export const createTestRun = (overrides: Partial<Run> = {}): Run => {
  const defaults: Run = {
    adapter: 'claude-cli',
    agent: faker.word.noun(),
    attempt: 1,
    closedAt: null,
    definitionHash: createId(),
    error: null,
    id: createId(),
    model: 'claude',
    outcome: null,
    stageId: faker.helpers.arrayElement(stageIds),
    startedAt: faker.date.recent().getTime(),
    stoppedAt: null,
    stopReason: null,
    ticketId: createId(),
  }

  return { ...defaults, ...overrides }
}
