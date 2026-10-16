export const CliExitCode = {
  Failure: 1,
  Success: 0,
} as const

export type CliExitCode = (typeof CliExitCode)[keyof typeof CliExitCode]

export type CommandHandler = () => Promise<number>

export interface RunCliInput {
  argv: string[]
  commands: Record<string, CommandHandler>
}
