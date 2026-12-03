import type { Store } from '../../../db'
import { closeStore } from '../../../db'
import { findRuns } from '../../run'
import { openStore } from './open-store-use-case'
import { requireTicketId } from './require-ticket-id-use-case'
import type { ShowStatsInput } from './show-stats-use-case.types'
import type { StatsReport } from './stats.types'
import { calculateStatsRows, calculateWindowStart } from './stats-service'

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
  const runMeasures = findRuns(store, {
    agent,
    definitionHash,
    stageId,
    startedFrom: calculateWindowStart({ now, sinceMs }),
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
