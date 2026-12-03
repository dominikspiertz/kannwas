import { faker } from '@faker-js/faker'
import { RunOutcome, RunStopReason } from '../../../db'
import type { StatsReport, StatsRow } from './stats.types'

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
