import { RunOutcome, RunStopReason } from '../../../db'
import { formatColumns, formatDuration, Separator } from '../../../shared/utils'
import type {
  StatsEventsReport,
  StatsListReport,
  StatsReport,
  StatsRunsReport,
} from './stats.types'
import type { TicketDetails, TicketDetailsRun } from './ticket-details.types'

const formatTicketLines = ({
  externalId,
  failureCount,
  reworkCount,
  stageId,
  status,
}: TicketDetails) => [
  externalId,
  ...formatColumns([
    ['Stage', stageId],
    ['Status', status],
    ['Failures', `${failureCount} in a row`],
    ['Reworks', `${reworkCount}`],
  ]),
]

const formatRunLines = ({
  agent,
  attempt,
  durationMs,
  firstErrorLine,
  outcome,
  stageId,
  stopReason,
  verdict,
}: TicketDetailsRun) => [
  'Newest run',
  ...formatColumns([
    ['Attempt', `${attempt}`],
    ['Agent', agent],
    ['Stage', stageId],
    ['Outcome', outcome ?? 'running'],
    // an open run has no verdict yet
    ...(outcome ? [['Verdict', verdict ?? 'none']] : []),
    ...(stopReason ? [['Stop reason', stopReason]] : []),
    // a duration of 0 is a real value, so only an absent one leaves the row out
    ...(durationMs === undefined ? [] : [['Duration', formatDuration(durationMs)]]),
    ...(firstErrorLine ? [['Error', firstErrorLine]] : []),
  ]),
]

const formatEventLines = ({ events, startedAt }: TicketDetailsRun) => {
  if (events.length === 0) {
    return ['The run has no tool call and no judgment on record.']
  }

  return [
    'Tool calls, refused tools and the judgment, by time since the run started',
    ...formatColumns(
      events.map(({ at, kind, summary }) => [`+${formatDuration(at - startedAt)}`, kind, summary])
    ),
  ]
}

const percentFactor = 100

const formatLabel = (value: string) => `${value.charAt(0).toUpperCase()}${value.slice(1)}`

// a rate or a duration of 0 is a real value, so only an absent one prints as a dash
const formatRate = (rate?: number) =>
  rate === undefined ? Separator.Dash : `${Math.round(rate * percentFactor)}%`

const formatOptionalDuration = (durationMs?: number) =>
  durationMs === undefined ? Separator.Dash : formatDuration(durationMs)

/**
 * The line over a stats view that says how far back it reaches: `Runs of the last 7d`, or
 * `All runs` when it has no limit. `title` is the plural noun the line is about, written with a
 * capital.
 */
const formatWindow = (title: string, sinceMs?: number) =>
  sinceMs ? `${title} of the last ${formatDuration(sinceMs)}` : `All ${title.toLowerCase()}`

/**
 * The line under a list that was cut at its limit, or no line when the list is whole.
 */
const formatCutLines = (
  noun: string,
  { isTruncated, limit }: Pick<StatsListReport<unknown>, 'isTruncated' | 'limit'>
) =>
  isTruncated ? [`The list is cut at ${limit} ${noun}. Raise --limit or narrow the filters.`] : []

export const formatTicketDetails = (ticketDetails: TicketDetails) => {
  const { run, condition } = ticketDetails
  const runLines = run ? [...formatRunLines(run), '', ...formatEventLines(run)] : ['No run yet.']

  return [...formatTicketLines(ticketDetails), '', condition, '', ...runLines].join(
    Separator.Newline
  )
}

export const formatStats = ({ rows, sinceMs }: StatsReport) => {
  const windowLine = formatWindow('Runs', sinceMs)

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

export const formatStatsRuns = ({ isTruncated, limit, rows, sinceMs }: StatsRunsReport) => {
  const windowLine = formatWindow('Runs', sinceMs)

  if (rows.length === 0) {
    return [windowLine, 'No runs match.'].join(Separator.Newline)
  }

  const table = formatColumns([
    ['Started', 'Ticket', 'Stage', 'Agent', 'Attempt', 'Outcome', 'Stop reason', 'Duration'],
    ...rows.map(
      ({
        agent,
        attempt,
        durationMs,
        outcome,
        stageId,
        startedAt,
        stopReason,
        ticketExternalId,
      }) => [
        new Date(startedAt).toISOString(),
        ticketExternalId,
        stageId,
        agent,
        `${attempt}`,
        // a run without an outcome is not closed yet
        outcome ?? 'open',
        stopReason ?? Separator.Dash,
        formatOptionalDuration(durationMs),
      ]
    ),
  ])

  return [windowLine, ...table, ...formatCutLines('runs', { isTruncated, limit })].join(
    Separator.Newline
  )
}

export const formatStatsEvents = ({ isTruncated, limit, rows, sinceMs }: StatsEventsReport) => {
  const windowLine = formatWindow('Events', sinceMs)

  if (rows.length === 0) {
    return [windowLine, 'No events match.'].join(Separator.Newline)
  }

  const table = formatColumns([
    ['Time', 'Ticket', 'Stage', 'Agent', 'Kind', 'Summary'],
    ...rows.map(({ agent, at, kind, stageId, summary, ticketExternalId }) => [
      new Date(at).toISOString(),
      ticketExternalId,
      stageId,
      agent,
      kind,
      summary,
    ]),
  ])

  return [windowLine, ...table, ...formatCutLines('events', { isTruncated, limit })].join(
    Separator.Newline
  )
}
