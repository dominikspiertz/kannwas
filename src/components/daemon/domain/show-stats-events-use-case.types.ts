import type { EventFilter } from '../../event'
import type { ShowStatsInput } from './show-stats-use-case.types'
import type { StatsEventKind } from './stats.types'

export interface ShowStatsEventsInput extends ShowStatsInput, Pick<EventFilter, 'runId'> {
  /**
   * How many of the newest events to list at most.
   */
  limit: number
  kind?: StatsEventKind
}
