import type { Store } from '../../../db'
import { closeStore } from '../../../db'
import { findLatestEvents } from '../../event'
import { openStore } from './open-store-use-case'
import { requireTicketId } from './require-ticket-id-use-case'
import type { ShowStatsEventsInput } from './show-stats-events-use-case.types'
import type { StatsEventsReport } from './stats.types'
import { StatsEventKind } from './stats.types'
import { calculateWindowStart, createStatsEventRows, truncateList } from './stats-service'

const createStatsEventsReport = (
  store: Store,
  {
    agent,
    definitionHash,
    kind,
    limit,
    now,
    runId,
    sinceMs,
    stageId,
    ticketExternalId,
  }: Omit<ShowStatsEventsInput, 'projectDir'>
): StatsEventsReport => {
  const ticketId = ticketExternalId ? requireTicketId(store, ticketExternalId) : undefined

  const listings = findLatestEvents(
    store,
    {
      agent,
      definitionHash,
      happenedFrom: calculateWindowStart({ now, sinceMs }),
      kinds: kind ? [kind] : Object.values(StatsEventKind),
      runId,
      stageId,
      ticketId,
    },
    limit + 1
  )

  const { isTruncated, rows } = truncateList(createStatsEventRows(listings), limit)

  return { isTruncated, limit, rows, sinceMs }
}

/**
 * Lists the newest events that have a line a person can read, narrowed by the filters it is given.
 * It reads straight from the store, so it answers whether a daemon runs or not.
 */
export const showStatsEvents = async ({ projectDir, ...input }: ShowStatsEventsInput) => {
  const store = await openStore(projectDir, { readOnly: true })

  try {
    return createStatsEventsReport(store, input)
  } finally {
    closeStore(store)
  }
}
