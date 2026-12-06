import { faker } from '@faker-js/faker'
import type { Run } from '../../../db/sqlite'
import { createId } from '../../../shared/utils'
import type { RunListing } from './run-repository.types'

const stageIds = ['backlog', 'doing', 'test', 'style', 'verify', 'done']

export const createTestRun = (overrides: Partial<Run> = {}): Run => {
  const defaults: Run = {
    agent: faker.word.noun(),
    attempt: 1,
    closedAt: null,
    definitionHash: createId(),
    error: null,
    harness: 'claude-code',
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

export const createTestRunListing = (overrides: Partial<RunListing> = {}): RunListing => {
  const {
    agent,
    attempt,
    closedAt,
    definitionHash,
    id,
    outcome,
    stageId,
    startedAt,
    stoppedAt,
    stopReason,
  } = createTestRun()

  const defaults: RunListing = {
    agent,
    attempt,
    closedAt,
    definitionHash,
    id,
    outcome,
    stageId,
    startedAt,
    stoppedAt,
    stopReason,
    ticketExternalId: faker.string.alphanumeric({ casing: 'upper', length: 8 }),
  }

  return { ...defaults, ...overrides }
}
