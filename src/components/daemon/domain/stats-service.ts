import type { Event, Run } from '../../../db'
import { EventKind, RunOutcome, RunStopReason } from '../../../db'
import { Separator, whitespacePattern } from '../../../shared/utils'
import type { EventListing } from '../../event'
import type { RunListing, RunMeasure } from '../../run'
import { calculateRunDurationMs } from './run-duration-service'
import type { ShowStatsInput } from './show-stats-use-case.types'
import type { StatsEventRow, StatsRow, StatsRunRow } from './stats.types'
import type { TicketDetailsEvent, TicketDetailsRun } from './ticket-details.types'
import { eventPayloadSchema } from './ticket-details-schema'

/**
 * What a person reads for an event, or nothing for a kind the view leaves out: a message and a
 * thought arrive in many small chunks, and a tool result and a plan repeat what the calls say.
 */
const pickEventSummary = ({ kind, payload }: Pick<Event, 'kind' | 'payload'>) => {
  const { data: eventPayload } = eventPayloadSchema.safeParse(payload)

  switch (kind) {
    case EventKind.ToolCall:
      return eventPayload?.title ?? ''
    case EventKind.ToolDenied:
      return eventPayload?.title && eventPayload.title !== eventPayload.tool
        ? `${eventPayload.tool}: ${eventPayload.title}`
        : (eventPayload?.tool ?? '')
    case EventKind.Report:
      return eventPayload?.reason ?? ''
    default:
      return
  }
}

const medianFraction = 0.5
const slowFraction = 0.95

function countKeys<K extends string>(keys: K[]) {
  const counts: Partial<Record<K, number>> = {}

  for (const key of keys) {
    counts[key] = (counts[key] ?? 0) + 1
  }

  return counts
}

/**
 * The nearest rank: the value at or above the share of the values asked for.
 */
const pickNearestRank = (sortedValues: number[], fraction: number) =>
  sortedValues[Math.ceil(fraction * sortedValues.length) - 1]

const summarizeGroup = ({ agent, stageId }: Pick<Run, 'agent' | 'stageId'>, runs: RunMeasure[]) => {
  const outcomes = runs.flatMap(({ outcome }) => (outcome ? [outcome] : []))
  const stopReasons = runs.flatMap(({ stopReason }) => (stopReason ? [stopReason] : []))
  const durationsMs = runs
    .flatMap(run => {
      const durationMs = calculateRunDurationMs(run)

      return durationMs === undefined ? [] : [durationMs]
    })
    .toSorted((first, second) => first - second)
  const outcomeCounts = countKeys(outcomes)
  const stopReasonCounts = countKeys(stopReasons)
  const { [RunOutcome.Reworked]: reworkedCount = 0 } = outcomeCounts
  const { [RunStopReason.Stranded]: strandedCount = 0 } = stopReasonCounts

  return {
    agent,
    durationP50Ms: pickNearestRank(durationsMs, medianFraction),
    durationP95Ms: pickNearestRank(durationsMs, slowFraction),
    openCount: runs.filter(({ closedAt }) => !closedAt).length,
    outcomeCounts,
    reworkRate: outcomes.length > 0 ? reworkedCount / outcomes.length : undefined,
    runCount: runs.length,
    stageId,
    stopReasonCounts,
    strandRate: strandedCount / runs.length,
  } satisfies StatsRow
}

/**
 * One row per stage and agent, ordered by stage and agent, so two calls over the same runs print
 * the same table.
 */
export const calculateStatsRows = (runMeasures: RunMeasure[]): StatsRow[] => {
  const runGroups = Map.groupBy(runMeasures, ({ agent, stageId }) =>
    JSON.stringify([stageId, agent])
  )

  return [...runGroups.values()]
    .flatMap(groupRuns => {
      const [firstRun] = groupRuns

      return firstRun ? [summarizeGroup(firstRun, groupRuns)] : []
    })
    .toSorted(
      (first, second) =>
        first.stageId.localeCompare(second.stageId) || first.agent.localeCompare(second.agent)
    )
}

/**
 * The earliest time a run or an event may carry to fall in the window, or none when the window has
 * no limit.
 */
export const calculateWindowStart = ({ now, sinceMs }: Pick<ShowStatsInput, 'now' | 'sinceMs'>) =>
  sinceMs ? now - sinceMs : undefined

/**
 * One more row than the limit is fetched to tell that the list was cut, so the extra one is dropped
 * here.
 */
export const truncateList = <R>(rows: R[], limit: number) => ({
  isTruncated: rows.length > limit,
  rows: rows.slice(0, limit),
})

export const createStatsRunRows = (listings: RunListing[]): StatsRunRow[] =>
  listings.map(
    ({
      agent,
      attempt,
      definitionHash,
      id,
      outcome,
      stageId,
      startedAt,
      stoppedAt,
      stopReason,
      ticketExternalId,
    }) => ({
      agent,
      attempt,
      definitionHash,
      durationMs: calculateRunDurationMs({ startedAt, stoppedAt }),
      id,
      outcome,
      stageId,
      startedAt,
      stopReason,
      ticketExternalId,
    })
  )

/**
 * The events that have a line a person can read; the others are left out.
 */
export const createStatsEventRows = (listings: EventListing[]): StatsEventRow[] =>
  listings.flatMap(({ payload, ...listing }) => {
    const summary = summarizeEvent({ kind: listing.kind, payload })

    return summary === undefined ? [] : [{ ...listing, summary }]
  })

/**
 * The line a person reads for an event, with its whitespace folded, or nothing for a kind the view
 * leaves out. An empty line is a kept event whose payload lacks the field.
 */
export const summarizeEvent = (event: Pick<Event, 'kind' | 'payload'>) =>
  pickEventSummary(event)?.replace(whitespacePattern, Separator.Space).trim()

export const summarizeEvents = (events: Event[]): TicketDetailsEvent[] =>
  events.flatMap(({ at, kind, payload }) => {
    const summary = summarizeEvent({ kind, payload })

    return summary === undefined ? [] : [{ at, kind, summary }]
  })

export const pickVerdict = (events: Event[]) => {
  const report = events.find(({ kind }) => kind === EventKind.Report)
  const { data: eventPayload } = eventPayloadSchema.safeParse(report?.payload)

  return eventPayload?.verdict?.verdict
}

export const summarizeRun = (run: Run): Omit<TicketDetailsRun, 'events'> => {
  const { agent, attempt, error, id, outcome, stageId, startedAt, stopReason } = run
  const [firstErrorLine] = (error ?? '').split(Separator.Newline)

  return {
    ...(firstErrorLine ? { firstErrorLine } : {}),
    agent,
    attempt,
    durationMs: calculateRunDurationMs(run),
    id,
    outcome,
    stageId,
    startedAt,
    stopReason,
  }
}
