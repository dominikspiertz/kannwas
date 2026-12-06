import { describe, expect, it } from 'bun:test'
import { EventKind } from '../../../db'
import type { AgentEvent } from '../../harness'
import { createEventPayload } from './event-service'

describe('event-service', () => {
  describe('createEventPayload', () => {
    it.each([
      [
        'a message',
        { content: { text: 'hi', type: 'text' }, sessionUpdate: 'agent_message_chunk' },
        EventKind.Message,
      ],
      [
        'a thought',
        { content: { text: 'hm', type: 'text' }, sessionUpdate: 'agent_thought_chunk' },
        EventKind.Thought,
      ],
      ['a plan', { entries: [], sessionUpdate: 'plan' }, EventKind.Plan],
      [
        'a tool call',
        { sessionUpdate: 'tool_call', title: 'Read', toolCallId: 'c' },
        EventKind.ToolCall,
      ],
      [
        'a tool result',
        { sessionUpdate: 'tool_call_update', toolCallId: 'c' },
        EventKind.ToolResult,
      ],
      [
        'a refused tool',
        { sessionUpdate: 'tool_denied', tool: 'Bash', toolCallId: 'c' },
        EventKind.ToolDenied,
      ],
    ] satisfies [string, AgentEvent, EventKind][])(
      'stores %s',
      (_description, agentEvent, kind) => {
        const eventPayload = createEventPayload(agentEvent)
        expect(eventPayload).toEqual({ kind, payload: JSON.stringify(agentEvent) })
      }
    )

    it('stores nothing for a report the store has no kind for', () => {
      const eventPayload = createEventPayload({ sessionUpdate: 'usage_update', size: 1, used: 1 })
      expect(eventPayload).toBeUndefined()
    })
  })
})
