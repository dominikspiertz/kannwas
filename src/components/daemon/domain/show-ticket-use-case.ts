import type { OpenStoreOptions, Store, Ticket } from '../../../db'
import { closeStore } from '../../../db'
import { inspectStore, loadDefinition } from '../../definition'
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
import { describeCondition } from './ticket-condition-service'
import { TicketDetailsError } from './ticket-details.errors'
import type { TicketDetails } from './ticket-details.types'
import { summarizeEvents, summarizeRun } from './ticket-details-service'

/**
 * The dispatch state of one ticket and the sentence that explains it. It reads what it needs for
 * the ticket itself, so a view of many tickets calls it once per ticket.
 */
const createTicketCondition = (
  store: Store,
  ticket: Ticket,
  { config, now }: CreateTicketConditionInput
) => {
  const dispatchState = judgeDispatch({
    latestRuns: findLatestFailedRunPairByTicketIdAndStageId(store, ticket.id, ticket.stageId),
    lease: findLeaseByTicketId(store, ticket.id),
    maxFailures: config.policy.runs.maxFailures,
    ticket,
  })

  const condition = describeCondition({
    dispatchState,
    hasStageAgent: config.stages.some(({ agent, id }) => id === ticket.stageId && !!agent),
    isDaemonRunning: !!findDaemonWithLock(store, now),
    ticket,
  })

  return { condition, dispatchState }
}

const summarizeLatestRun = (store: Store, ticket: Ticket, now: number) => {
  const run = findLatestRunByTicketId(store, ticket.id)

  return (
    run && {
      ...summarizeRun(run, now),
      events: summarizeEvents(findEventsByRunId(store, run.id)),
    }
  )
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
  const run = summarizeLatestRun(store, ticket, now)

  return {
    ...createTicketCondition(store, ticket, { config: definition.config, now }),
    ...(run ? { run } : {}),
    externalId,
    failureCount,
    reworkCount,
    stageId,
    status,
  }
}

/**
 * Reads straight from the store, so it answers whether a daemon runs or not. A store or a
 * definition the daemon could not use is refused as the daemon refuses it.
 */
export const showTicket = async ({ projectDir, ...input }: ShowTicketInput) => {
  // `show` only reads: it writes nothing to the store file, and a writer does not hold it up.
  const openStoreOptions: OpenStoreOptions = { readOnly: true }
  const inspectStoreResult = await inspectStore(projectDir, openStoreOptions)
  const store = openStore(projectDir, inspectStoreResult, openStoreOptions)

  try {
    return createTicketDetails(store, input)
  } finally {
    closeStore(store)
  }
}
