export const TicketStatus = {
  None: 'none',
  Working: 'working',
  AwaitingHuman: 'awaiting_human',
  BlockedExternal: 'blocked_external',
  Errored: 'errored',
  Stalled: 'stalled',
  HandedOff: 'handed_off',
} as const

export type TicketStatus = (typeof TicketStatus)[keyof typeof TicketStatus]
