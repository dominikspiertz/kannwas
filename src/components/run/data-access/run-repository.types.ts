import type { Run, Ticket } from '../../../db/sqlite'

/**
 * What narrows the runs a query returns: each member given keeps only the runs that match it.
 */
export interface RunFilter
  extends Partial<Pick<Run, 'agent' | 'definitionHash' | 'stageId' | 'ticketId'>> {
  outcome?: NonNullable<Run['outcome']>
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

/**
 * A run as a list shows it: the measure of the run with the definition it ran under and the ticket it
 * worked on, named as the board names it.
 */
export interface RunListing extends RunMeasure, Pick<Run, 'attempt' | 'definitionHash'> {
  ticketExternalId: Ticket['externalId']
}
