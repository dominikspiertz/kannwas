import { faker } from '@faker-js/faker'
import { EventKind, RunOutcome, RunStopReason, TicketStatus } from '../../../db'
import { createId } from '../../../shared/utils'
import { DispatchState } from './dispatch-service.types'
import type { TicketDetails, TicketDetailsEvent, TicketDetailsRun } from './ticket-details.types'

const stageIds = ['backlog', 'doing', 'review', 'done']

export const createTestTicketDetailsEvent = (
  overrides: Partial<TicketDetailsEvent> = {}
): TicketDetailsEvent => {
  const defaults: TicketDetailsEvent = {
    at: faker.date.recent().getTime(),
    kind: faker.helpers.arrayElement([EventKind.ToolCall, EventKind.ToolDenied, EventKind.Report]),
    summary: faker.lorem.sentence(),
  }

  return { ...defaults, ...overrides }
}

export const createTestTicketDetailsRun = (
  overrides: Partial<TicketDetailsRun> = {}
): TicketDetailsRun => {
  const defaults: TicketDetailsRun = {
    agent: faker.word.noun(),
    attempt: faker.number.int({ max: 5, min: 1 }),
    durationMs: faker.number.int({ max: 600_000, min: 1000 }),
    events: [createTestTicketDetailsEvent()],
    id: createId(),
    outcome: faker.helpers.enumValue(RunOutcome),
    stageId: faker.helpers.arrayElement(stageIds),
    startedAt: faker.date.recent().getTime(),
    stopReason: faker.helpers.enumValue(RunStopReason),
  }

  return { ...defaults, ...overrides }
}

export const createTestTicketDetails = (overrides: Partial<TicketDetails> = {}): TicketDetails => {
  const defaults: TicketDetails = {
    condition: faker.lorem.sentence(),
    dispatchState: faker.helpers.enumValue(DispatchState),
    externalId: `TASK-${faker.number.int({ max: 99, min: 1 })}`,
    failureCount: faker.number.int({ max: 3, min: 0 }),
    reworkCount: faker.number.int({ max: 3, min: 0 }),
    run: createTestTicketDetailsRun(),
    stageId: faker.helpers.arrayElement(stageIds),
    status: faker.helpers.enumValue(TicketStatus),
  }

  return { ...defaults, ...overrides }
}
