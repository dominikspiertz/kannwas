import type { Run, RunOutcome, RunStopReason } from '../../../db'
import type { ShowStatsInput } from './show-stats-use-case.types'

/**
 * The runs of one agent in one stage, counted. The text view and the JSON view both render this
 * object.
 */
export interface StatsRow extends Pick<Run, 'agent' | 'stageId'> {
  /**
   * The agent time of the middle run and of the slowest 5 in 100, from the start to the stop.
   * Absent while no run of the row has stopped.
   */
  durationP50Ms?: number
  durationP95Ms?: number
  /**
   * Runs that are not closed yet.
   */
  openCount: number
  outcomeCounts: Partial<Record<RunOutcome, number>>
  /**
   * The runs that ended in a rework, as a share of the runs that have an outcome. Absent while
   * none has.
   */
  reworkRate?: number
  runCount: number
  stopReasonCounts: Partial<Record<RunStopReason, number>>
  /**
   * The runs a sweep stranded, as a share of all runs of the row.
   */
  strandRate: number
}

/**
 * The rows with the window they cover, so a reader of either view sees how far back they reach.
 */
export interface StatsReport extends Pick<ShowStatsInput, 'sinceMs'> {
  rows: StatsRow[]
}
