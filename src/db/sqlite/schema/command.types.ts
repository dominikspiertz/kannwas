export const CommandVerb = {
  Poke: 'poke',
  Run: 'run',
  Cancel: 'cancel',
  OpenBoard: 'open_board',
  Refresh: 'refresh',
  Shutdown: 'shutdown',
} as const

export type CommandVerb = (typeof CommandVerb)[keyof typeof CommandVerb]
