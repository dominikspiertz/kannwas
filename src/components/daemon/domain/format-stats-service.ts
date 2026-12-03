import { RunOutcome, RunStopReason } from '../../../db'
import { formatColumns, formatDuration, Separator } from '../../../shared/utils'
import type { StatsReport } from './stats.types'

const percentFactor = 100

const formatLabel = (value: string) => `${value.charAt(0).toUpperCase()}${value.slice(1)}`

// a rate or a duration of 0 is a real value, so only an absent one prints as a dash
const formatRate = (rate?: number) =>
  rate === undefined ? Separator.Dash : `${Math.round(rate * percentFactor)}%`

const formatOptionalDuration = (durationMs?: number) =>
  durationMs === undefined ? Separator.Dash : formatDuration(durationMs)

export const formatStats = ({ rows, sinceMs }: StatsReport) => {
  const windowLine = sinceMs ? `Runs of the last ${formatDuration(sinceMs)}` : 'All runs'

  if (rows.length === 0) {
    return [windowLine, 'No runs match.'].join(Separator.Newline)
  }

  const table = formatColumns([
    [
      'Stage',
      'Agent',
      'Runs',
      'Open',
      ...Object.values(RunOutcome).map(formatLabel),
      formatLabel(RunStopReason.Stranded),
      'p50',
      'p95',
      'Rework rate',
    ],
    ...rows.map(
      ({
        agent,
        durationP50Ms,
        durationP95Ms,
        openCount,
        outcomeCounts,
        reworkRate,
        runCount,
        stageId,
        stopReasonCounts,
      }) => [
        stageId,
        agent,
        `${runCount}`,
        `${openCount}`,
        ...Object.values(RunOutcome).map(outcome => `${outcomeCounts[outcome] ?? 0}`),
        `${stopReasonCounts[RunStopReason.Stranded] ?? 0}`,
        formatOptionalDuration(durationP50Ms),
        formatOptionalDuration(durationP95Ms),
        formatRate(reworkRate),
      ]
    ),
  ])

  return [windowLine, ...table].join(Separator.Newline)
}
