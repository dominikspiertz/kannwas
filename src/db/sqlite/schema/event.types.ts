export const EventKind = {
  Message: 'message',
  Thought: 'thought',
  ToolCall: 'tool_call',
  ToolResult: 'tool_result',
  ToolDenied: 'tool_denied',
  Plan: 'plan',
  Report: 'report',
  BoardWrite: 'board_write',
  Note: 'note',
} as const

export type EventKind = (typeof EventKind)[keyof typeof EventKind]
