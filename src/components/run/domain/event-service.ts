import { EventKind } from '../../../db'
import type { AgentEvent } from '../../agent'
import type { CreateEventPayloadResult } from './event-service.types'

const eventKinds: Partial<Record<AgentEvent['sessionUpdate'], EventKind>> = {
  agent_message_chunk: EventKind.Message,
  agent_thought_chunk: EventKind.Thought,
  plan: EventKind.Plan,
  tool_call: EventKind.ToolCall,
  tool_call_update: EventKind.ToolResult,
}

/**
 * The event row for something the agent reported, with the report as its payload. What the store
 * has no kind for, such as a usage update, gives no row.
 */
export const createEventPayload = (agentEvent: AgentEvent): CreateEventPayloadResult => {
  const kind = eventKinds[agentEvent.sessionUpdate]

  if (!kind) {
    return undefined
  }

  return { kind, payload: JSON.stringify(agentEvent) }
}
