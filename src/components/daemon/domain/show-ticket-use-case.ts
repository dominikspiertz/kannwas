import type { Store, Ticket } from '../../../db'
import { closeStore } from '../../../db'
import { findStageAgent, loadDefinition } from '../../definition'
import { findEventsByRunId } from '../../event'
import {
  findLatestFailedRunPairByTicketIdAndStageId,
  findLatestRunByTicketId,
  findLeaseByTicketId,
} from '../../run'
import { findTicketByExternalId } from '../../ticket'
import { findDaemonWithLock } from '../data-access'
import { DaemonUnavailableError } from './daemon.errors'
import { DaemonProblem } from './daemon.types'
import { judgeDispatch } from './dispatch-service'
import { openStore } from './open-store-use-case'
import type { CreateTicketConditionInput, ShowTicketInput } from './show-ticket-use-case.types'
import { pickVerdict, summarizeEvents, summarizeRun } from './stats-service'
import { describeCondition } from './ticket-condition-service'
import { TicketDetailsError } from './ticket-details.errors'
import type { TicketDetails } from './ticket-details.types'

/**
 * The dispatch state of one ticket and the sentence that explains it. It reads what it needs for
 * the ticket itself, so a view of many tickets calls it once per ticket.
 */
const createTicketCondition = (
  store: Store,
  ticket: Ticket,
  { config, definition, now }: CreateTicketConditionInput
) => {
  const dispatchState = judgeDispatch({
    latestRuns: findLatestFailedRunPairByTicketIdAndStageId(store, ticket.id, ticket.stageId),
    lease: findLeaseByTicketId(store, ticket.id),
    maxFailures: config.policy.runs.maxFailures,
    ticket,
  })

  const condition = describeCondition({
    dispatchState,
    isDaemonRunning: !!findDaemonWithLock(store, now),
    stageAgent: findStageAgent({ ...definition, config }, ticket.stageId),
    ticket,
  })

  return { condition, dispatchState }
}

const summarizeLatestRun = (store: Store, ticket: Ticket) => {
  const run = findLatestRunByTicketId(store, ticket.id)

  if (!run) {
    return
  }

  const events = findEventsByRunId(store, run.id)

  return { ...summarizeRun(run), events: summarizeEvents(events), verdict: pickVerdict(events) }
}

const createTicketDetails = (
  store: Store,
  { now, ticketExternalId }: Omit<ShowTicketInput, 'projectDir'>
): TicketDetails => {
  const definition = loadDefinition(store)

  if (!definition) {
    throw new DaemonUnavailableError({ problem: DaemonProblem.NoDefinition })
  }

  const ticket = findTicketByExternalId(store, ticketExternalId)

  if (!ticket) {
    throw new TicketDetailsError(ticketExternalId)
  }

  const { externalId, failureCount, reworkCount, stageId, status } = ticket
  const run = summarizeLatestRun(store, ticket)

  return {
    ...createTicketCondition(store, ticket, { ...definition, now }),
    ...(run ? { run } : {}),
    externalId,
    failureCount,
    reworkCount,
    stageId,
    status,
  }
}

/**
 * Reads straight from the store, so it answers whether a daemon runs or not.
 */
export const showTicket = async ({ projectDir, ...input }: ShowTicketInput) => {
  const store = await openStore(projectDir, { readOnly: true })

  try {
    return createTicketDetails(store, input)
  } finally {
    closeStore(store)
  }
}
