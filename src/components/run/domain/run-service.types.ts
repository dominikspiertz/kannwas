import type { runAgent } from '../../harness'

type AgentTurn = Awaited<ReturnType<typeof runAgent>>

export type AgentStopReason = AgentTurn['stopReason']

export interface ClassifyRunStopReasonInput {
  agentStopReason: AgentStopReason
  /**
   * Whether the run refused a tool the agent asked for.
   */
  wasToolDenied: boolean
  /**
   * Whether the caller asked the agent to stop, as a daemon that is stopping does.
   */
  isStopRequested: boolean
}
