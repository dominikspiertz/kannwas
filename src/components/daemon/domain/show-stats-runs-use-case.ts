import type { Store } from '../../../db'
import { closeStore } from '../../../db'
import { findLatestRuns } from '../../run'
import { openStore } from './open-store-use-case'
import { requireTicketId } from './require-ticket-id-use-case'
import type { ShowStatsRunsInput } from './show-stats-runs-use-case.types'
import type { StatsRunsReport } from './stats.types'
import { calculateWindowStart, createStatsRunRows, truncateList } from './stats-service'

const createStatsRunsReport = (
  store: Store,
  {
    agent,
    definitionHash,
    limit,
    now,
    outcome,
    sinceMs,
    stageId,
    ticketExternalId,
  }: Omit<ShowStatsRunsInput, 'projectDir'>
): StatsRunsReport => {
  const ticketId = ticketExternalId ? requireTicketId(store, ticketExternalId) : undefined

  const listings = findLatestRuns(
    store,
    {
      agent,
      definitionHash,
      outcome,
      stageId,
      startedFrom: calculateWindowStart({ now, sinceMs }),
      ticketId,
    },
    limit + 1
  )

  const { isTruncated, rows } = truncateList(createStatsRunRows(listings), limit)

  return { isTruncated, limit, rows, sinceMs }
}

/**
 * Lists the newest runs in the store, narrowed by the filters it is given. It reads straight from
 * the store, so it answers whether a daemon runs or not.
 */
export const showStatsRuns = async ({ projectDir, ...input }: ShowStatsRunsInput) => {
  const store = await openStore(projectDir, { readOnly: true })

  try {
    return createStatsRunsReport(store, input)
  } finally {
    closeStore(store)
  }
}
