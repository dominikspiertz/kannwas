import type { runAgent } from '../../agent'

type AgentTurn = Awaited<ReturnType<typeof runAgent>>

export type AgentStopReason = AgentTurn['stopReason']

export interface ClassifyRunStopReasonInput {
  agentStopReason: AgentStopReason
  deniedTools: AgentTurn['deniedTools']
  /**
   * Whether the caller asked the agent to stop, as a daemon that is stopping does.
   */
  isStopRequested: boolean
}
