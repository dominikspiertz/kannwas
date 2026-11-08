import type { Run } from '../../../db'
import { RunOutcome, RunStopReason, TicketStatus } from '../../../db'
import type { AgentStopReason } from './run-service.types'

const uuidPattern = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g
const pathPattern = /\S*\/\S*/g
const numberPattern = /\d+/g
const variablePart = '#'

const runStopReasons = {
  cancelled: RunStopReason.Cancelled,
  end_turn: RunStopReason.EndTurn,
  max_tokens: RunStopReason.MaxTurns,
  max_turn_requests: RunStopReason.MaxTurns,
  refusal: RunStopReason.Refusal,
} satisfies Record<AgentStopReason, RunStopReason>

/**
 * Takes out the parts of an error text that differ from run to run, such as a uuid, a path or a
 * number, so that the same failure reads the same every time.
 */
const maskVariableParts = (text: string) =>
  text
    .replace(uuidPattern, variablePart)
    .replace(pathPattern, variablePart)
    .replace(numberPattern, variablePart)

/**
 * The stop reason of a run for the way an agent turn ended, where a turn that ran out of tokens or
 * of requests counts as the cap on turns.
 */
export const classifyRunStopReason = (agentStopReason: AgentStopReason) =>
  runStopReasons[agentStopReason]

/**
 * The status a run leaves its ticket in. A run that failed leaves it errored. A run the daemon
 * cancelled leaves it free, so the next start works it again. A run that ended without a verdict
 * leaves it waiting for a person, so the same agent does not run again at once.
 */
export const classifyTicketStatus = ({
  outcome,
  stopReason,
}: Pick<Run, 'outcome' | 'stopReason'>) => {
  if (outcome === RunOutcome.Failed) {
    return TicketStatus.Errored
  }

  if (stopReason === RunStopReason.Cancelled) {
    return TicketStatus.None
  }

  return TicketStatus.AwaitingHuman
}

/**
 * What identifies the way a run failed: its stop reason and the first line of its error, without
 * the variable parts, in lower case. Two runs with the same key failed the same way.
 */
export const createFailureKey = ({ error, stopReason }: Pick<Run, 'error' | 'stopReason'>) => {
  const [firstLine = ''] = (error ?? '').split('\n')

  return `${stopReason}: ${maskVariableParts(firstLine).trim().toLowerCase()}`
}

export const isSameFailure = (
  run: Pick<Run, 'error' | 'stopReason'>,
  otherRun: Pick<Run, 'error' | 'stopReason'>
) => createFailureKey(run) === createFailureKey(otherRun)
