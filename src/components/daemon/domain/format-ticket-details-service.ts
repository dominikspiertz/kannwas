import { formatColumns, formatDuration, Separator } from '../../../shared/utils'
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

  return [...formatTicketLines(ticketDetails), '', condition, '', ...runLines].join(
    Separator.Newline
  )
}
