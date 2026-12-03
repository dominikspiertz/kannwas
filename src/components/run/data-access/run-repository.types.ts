import type { Run } from '../../../db/sqlite'

/**
 * What narrows the runs a query returns: each member given keeps only the runs that match it.
 */
export interface RunFilter
  extends Partial<Pick<Run, 'agent' | 'definitionHash' | 'stageId' | 'ticketId'>> {
  /**
   * The earliest start time of a run to keep, in ms.
   */
  startedFrom?: number
}

/**
 * What a calculation over many runs reads of each: who ran, where, when it started, stopped and
 * closed, and how it ended. The rest of the row stays in the store.
 */
export type RunMeasure = Pick<
  Run,
  'agent' | 'closedAt' | 'id' | 'outcome' | 'stageId' | 'startedAt' | 'stoppedAt' | 'stopReason'
>
