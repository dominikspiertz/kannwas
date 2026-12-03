import { faker } from '@faker-js/faker'
import { EventKind, RunOutcome, RunStopReason } from '../../../db'
import { createId } from '../../../shared/utils'
import type { StatsEventRow, StatsReport, StatsRow, StatsRunRow } from './stats.types'

const stageIds = ['backlog', 'doing', 'review', 'done']

export const createTestStatsRow = (overrides: Partial<StatsRow> = {}): StatsRow => {
  const defaults: StatsRow = {
    agent: faker.word.noun(),
    openCount: 0,
    outcomeCounts: { [RunOutcome.Advanced]: 1 },
    runCount: 1,
    stageId: faker.helpers.arrayElement(stageIds),
    stopReasonCounts: { [RunStopReason.EndTurn]: 1 },
    strandRate: 0,
  }

  return { ...defaults, ...overrides }
}

export const createTestStatsReport = (overrides: Partial<StatsReport> = {}): StatsReport => {
  const defaults: StatsReport = { rows: [createTestStatsRow()] }

  return { ...defaults, ...overrides }
}

export const createTestStatsRunRow = (overrides: Partial<StatsRunRow> = {}): StatsRunRow => {
  const defaults: StatsRunRow = {
    agent: faker.word.noun(),
    attempt: faker.number.int({ max: 5, min: 1 }),
    definitionHash: createId(),
    id: createId(),
    outcome: RunOutcome.Advanced,
    stageId: faker.helpers.arrayElement(stageIds),
    startedAt: faker.date.recent().getTime(),
    stopReason: RunStopReason.EndTurn,
    ticketExternalId: faker.string.alphanumeric({ casing: 'upper', length: 8 }),
  }

  return { ...defaults, ...overrides }
}

export const createTestStatsEventRow = (overrides: Partial<StatsEventRow> = {}): StatsEventRow => {
  const defaults: StatsEventRow = {
    agent: faker.word.noun(),
    at: faker.date.recent().getTime(),
    kind: EventKind.ToolCall,
    runId: createId(),
    stageId: faker.helpers.arrayElement(stageIds),
    summary: faker.lorem.sentence(),
    ticketExternalId: faker.string.alphanumeric({ casing: 'upper', length: 8 }),
  }

  return { ...defaults, ...overrides }
}
