import type { runAgent } from '../../agent'

export type AgentStopReason = Awaited<ReturnType<typeof runAgent>>['stopReason']
