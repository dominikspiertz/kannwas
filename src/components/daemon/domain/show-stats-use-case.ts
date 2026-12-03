import type { Store } from '../../../db'
import { closeStore } from '../../../db'
import { findRunMeasures } from '../../run'
import { findTicketByExternalId } from '../../ticket'
import { openStore } from './open-store-use-case'
import type { ShowStatsInput } from './show-stats-use-case.types'
import { StatsError } from './stats.errors'
import type { StatsReport } from './stats.types'
import { calculateStatsRows } from './stats-service'

const requireTicketId = (store: Store, ticketExternalId: string) => {
  const ticket = findTicketByExternalId(store, ticketExternalId)

  if (!ticket) {
    throw new StatsError(ticketExternalId)
  }

  return ticket.id
}

const createStatsReport = (
  store: Store,
  {
    agent,
    definitionHash,
    now,
    sinceMs,
    stageId,
    ticketExternalId,
  }: Omit<ShowStatsInput, 'projectDir'>
): StatsReport => {
  const ticketId = ticketExternalId ? requireTicketId(store, ticketExternalId) : undefined
  const runMeasures = findRunMeasures(store, {
    agent,
    definitionHash,
    stageId,
    startedFrom: sinceMs ? now - sinceMs : undefined,
    ticketId,
  })

  return { rows: calculateStatsRows(runMeasures), sinceMs }
}

/**
 * Counts the runs in the store per stage and agent, narrowed by the filters it is given. It reads
 * straight from the store, so it answers whether a daemon runs or not.
 */
export const showStats = async ({ projectDir, ...input }: ShowStatsInput) => {
  const store = await openStore(projectDir, { readOnly: true })

  try {
    return createStatsReport(store, input)
  } finally {
    closeStore(store)
  }
}
