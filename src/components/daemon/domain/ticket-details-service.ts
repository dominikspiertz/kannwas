import type { Event, Run } from '../../../db'
import { EventKind } from '../../../db'
import { Separator, whitespacePattern } from '../../../shared/utils'
import type { TicketDetailsEvent, TicketDetailsRun } from './ticket-details.types'
import { eventPayloadSchema } from './ticket-details-schema'

/**
 * What a person reads for an event, or nothing for a kind the view leaves out: a message and a
 * thought arrive in many small chunks, and a tool result and a plan repeat what the calls say.
 */
const summarizeEvent = ({ kind, payload }: Pick<Event, 'kind' | 'payload'>) => {
  const { data: eventPayload } = eventPayloadSchema.safeParse(payload)

  switch (kind) {
    case EventKind.ToolCall:
      return eventPayload?.title ?? ''
    case EventKind.ToolDenied:
      return eventPayload?.tool ?? ''
    case EventKind.Report:
      return eventPayload?.reason ?? ''
    default:
      return
  }
}

export const summarizeEvents = (events: Event[]): TicketDetailsEvent[] =>
  events.flatMap(({ at, kind, payload }) => {
    const summary = summarizeEvent({ kind, payload })

    // an empty summary is a kept event whose payload lacks the field; only a left-out kind is absent
    return summary === undefined
      ? []
      : [{ at, kind, summary: summary.replace(whitespacePattern, ' ').trim() }]
  })

export const summarizeRun = (
  { agent, attempt, closedAt, error, id, outcome, stageId, startedAt, stopReason }: Run,
  now: number
): Omit<TicketDetailsRun, 'events'> => {
  const [firstErrorLine] = (error ?? '').split(Separator.Newline)

  return {
    ...(firstErrorLine ? { firstErrorLine } : {}),
    agent,
    attempt,
    durationMs: (closedAt ?? now) - startedAt,
    id,
    outcome,
    stageId,
    startedAt,
    stopReason,
  }
}
