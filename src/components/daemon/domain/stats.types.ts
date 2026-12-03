import type { Run, RunOutcome, RunStopReason } from '../../../db'
import { EventKind } from '../../../db'
import type { EventListing } from '../../event'
import type { RunListing } from '../../run'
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

/**
 * The views of `kannwas stats` besides the table of counts.
 */
export const StatsView = {
  Events: 'events',
  Runs: 'runs',
} as const

export type StatsView = (typeof StatsView)[keyof typeof StatsView]

/**
 * The kinds of event the events view lists: the ones that have a line a person can read.
 */
export const StatsEventKind = {
  Report: EventKind.Report,
  ToolCall: EventKind.ToolCall,
  ToolDenied: EventKind.ToolDenied,
} as const

export type StatsEventKind = (typeof StatsEventKind)[keyof typeof StatsEventKind]

export interface StatsRunRow
  extends Pick<
    RunListing,
    | 'agent'
    | 'attempt'
    | 'definitionHash'
    | 'id'
    | 'outcome'
    | 'stageId'
    | 'startedAt'
    | 'stopReason'
    | 'ticketExternalId'
  > {
  /**
   * The agent time, from the start to the stop. Absent while the run has not stopped.
   */
  durationMs?: number
}

export interface StatsEventRow
  extends Pick<EventListing, 'agent' | 'at' | 'kind' | 'runId' | 'stageId' | 'ticketExternalId'> {
  summary: string
}

/**
 * The newest rows that match, the window they cover, and whether more matched than the limit let
 * through.
 */
export interface StatsListReport<R> extends Pick<ShowStatsInput, 'sinceMs'> {
  isTruncated: boolean
  limit: number
  rows: R[]
}

export type StatsRunsReport = StatsListReport<StatsRunRow>

export type StatsEventsReport = StatsListReport<StatsEventRow>
