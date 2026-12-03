import type { Run } from '../../../db'
import { RunOutcome, RunStopReason } from '../../../db'
import type { RunMeasure } from '../../run'
import type { StatsRow } from './stats.types'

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
    .flatMap(({ startedAt, stoppedAt }) => (stoppedAt ? [stoppedAt - startedAt] : []))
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
