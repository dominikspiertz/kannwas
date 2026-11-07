import { RunStopReason } from '../../../db'
import type { AgentStopReason } from './run-service.types'

const runStopReasons = {
  cancelled: RunStopReason.Cancelled,
  end_turn: RunStopReason.EndTurn,
  max_tokens: RunStopReason.MaxTurns,
  max_turn_requests: RunStopReason.MaxTurns,
  refusal: RunStopReason.Refusal,
} satisfies Record<AgentStopReason, RunStopReason>

/**
 * The stop reason of a run for the way an agent turn ended, where a turn that ran out of tokens or
 * of requests counts as the cap on turns.
 */
export const classifyRunStopReason = (agentStopReason: AgentStopReason) =>
  runStopReasons[agentStopReason]
