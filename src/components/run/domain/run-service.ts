import type { Run } from '../../../db'
import { RunOutcome, RunStopReason, TicketStatus } from '../../../db'
import { AgentRunError } from '../../agent'
import { BoardUnavailableError } from '../../board'
import { RunStartError } from './run.errors'
import { RunStartProblem } from './run.types'
import type { AgentStopReason, ClassifyRunStopReasonInput } from './run-service.types'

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

// The stage agent entry only completes the record: that failure is thrown before a run exists.
const runStartStopReasons = {
  [RunStartProblem.Interrupted]: RunStopReason.Interrupted,
  [RunStartProblem.LeaseLost]: RunStopReason.LeaseLost,
  [RunStartProblem.StageAgentUnavailable]: RunStopReason.AgentUnavailable,
} satisfies Record<RunStartProblem, RunStopReason>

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
 * of requests counts as the cap on turns. The harness reports one stop, `cancelled`, for three
 * things: our own stop, a tool the agent asked for without a grant, and a stop nobody asked for (the
 * timeout of the agent, or the harness ending the turn). The first two are told apart here; the
 * third has no stop reason, because it is a failure and not a way a turn ends.
 */
export const classifyRunStopReason = ({
  agentStopReason,
  wasToolDenied,
  isStopRequested,
}: ClassifyRunStopReasonInput): RunStopReason | undefined => {
  if (agentStopReason !== 'cancelled' || isStopRequested) {
    return runStopReasons[agentStopReason]
  }

  return wasToolDenied ? RunStopReason.ToolDenied : undefined
}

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
 * The stop reason of a run that failed, by the error that ended it. An error no one named is a plain
 * `error`.
 */
export const classifyRunFailure = (error: Error): RunStopReason => {
  if (error instanceof RunStartError) {
    return runStartStopReasons[error.runStartFailure.problem]
  }

  if (error instanceof AgentRunError) {
    return RunStopReason.AgentUnavailable
  }

  return error instanceof BoardUnavailableError
    ? RunStopReason.BoardUnavailable
    : RunStopReason.Error
}

/**
 * What identifies the text of a failure: its stop reason and the first line of its error, without
 * the variable parts, in lower case. It tells two plain errors apart; the other stop reasons are
 * told apart by themselves.
 */
export const createFailureKey = ({ error, stopReason }: Pick<Run, 'error' | 'stopReason'>) => {
  const [firstLine = ''] = (error ?? '').split('\n')

  return `${stopReason}: ${maskVariableParts(firstLine).trim().toLowerCase()}`
}

/**
 * Whether two runs failed the same way: with the same stop reason, and for a plain `error`, which
 * the code has no name for, with the same error text.
 */
export const isSameFailure = (
  run: Pick<Run, 'error' | 'stopReason'>,
  otherRun: Pick<Run, 'error' | 'stopReason'>
) => {
  if (run.stopReason !== otherRun.stopReason) {
    return false
  }

  return (
    run.stopReason !== RunStopReason.Error || createFailureKey(run) === createFailureKey(otherRun)
  )
}
