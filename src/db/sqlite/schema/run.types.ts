export const RunStopReason = {
  EndTurn: 'end_turn',
  MaxTurns: 'max_turns',
  Refusal: 'refusal',
  Cancelled: 'cancelled',
  Error: 'error',
  Stranded: 'stranded',
  ToolDenied: 'tool_denied',
} as const

export type RunStopReason = (typeof RunStopReason)[keyof typeof RunStopReason]

export const RunOutcome = {
  Advanced: 'advanced',
  Reworked: 'reworked',
  Halted: 'halted',
  Failed: 'failed',
} as const

export type RunOutcome = (typeof RunOutcome)[keyof typeof RunOutcome]
