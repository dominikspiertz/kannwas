import type { RunFilter } from '../../run'
import type { ShowStatsInput } from './show-stats-use-case.types'

export interface ShowStatsRunsInput extends ShowStatsInput, Pick<RunFilter, 'outcome'> {
  /**
   * How many of the newest runs to list at most.
   */
  limit: number
}
