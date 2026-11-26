export const CliExitCode = {
  Failure: 1,
  Success: 0,
} as const

export type CliExitCode = (typeof CliExitCode)[keyof typeof CliExitCode]

/**
 * Receives the arguments the command name declares (`run <ticket>`) as strings, then the options
 * object of the parser.
 */
export type CommandHandler = (...args: never[]) => Promise<void>

export interface RunParserInput {
  argv: string[]
  commands: Record<string, CommandHandler>
}
