import prettyMs from 'pretty-ms'
import type { TicketDetails, TicketDetailsRun } from './ticket-details.types'

const formatDuration = (ms: number) => prettyMs(ms, { secondsDecimalDigits: 0 })

/**
 * Indented lines with every column as wide as its widest cell. Only the last column holds free
 * text; the others hold labels, kinds and durations, whose length is their width.
 */
const formatColumns = (rows: string[][]) =>
  rows.map(row => {
    const cells = row.map((cell, index) =>
      index === row.length - 1
        ? cell
        : cell.padEnd(Math.max(...rows.map(otherRow => otherRow[index]?.length ?? 0)))
    )

    return `  ${cells.join('  ')}`
  })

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
}: TicketDetailsRun) => [
  'Newest run',
  ...formatColumns([
    ['Attempt', `${attempt}`],
    ['Agent', agent],
    ['Stage', stageId],
    ['Outcome', outcome ?? 'running'],
    ...(stopReason ? [['Stop reason', stopReason]] : []),
    ['Duration', formatDuration(durationMs)],
    ...(firstErrorLine ? [['Error', firstErrorLine]] : []),
  ]),
]

const formatEventLines = ({ events, startedAt }: TicketDetailsRun) => {
  if (events.length === 0) {
    return ['The run called no tool and has no judgment.']
  }

  return [
    'Tool calls, refused tools and the judgment, by time since the run started',
    ...formatColumns(
      events.map(({ at, kind, summary }) => [`+${formatDuration(at - startedAt)}`, kind, summary])
    ),
  ]
}

export const formatTicketDetails = (ticketDetails: TicketDetails) => {
  const { run, condition } = ticketDetails
  const runLines = run ? [...formatRunLines(run), '', ...formatEventLines(run)] : ['No run yet.']

  return [...formatTicketLines(ticketDetails), '', condition, '', ...runLines].join('\n')
}
