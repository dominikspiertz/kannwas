import type { CAC } from 'cac'

export const CliExitCode = {
  Failure: 1,
  Success: 0,
} as const

export type CliExitCode = (typeof CliExitCode)[keyof typeof CliExitCode]

export interface CommandHandlerInput<T extends string = string> {
  /**
   * The values of the arguments the command declares, by the name it gave each.
   */
  args: Record<T, string>
  options: Record<string, unknown>
}

export interface CommandFlag {
  description: string
  flag: string
}

export type CommandHandler<T extends string = string> = (
  input: CommandHandlerInput<T>
) => Promise<void>

export interface CommandDefinition<T extends string = string> {
  /**
   * The names of the arguments a person must give after the command name, in order. A command
   * with none declares an empty list.
   */
  args: T[]
  flags?: CommandFlag[]
  handler: CommandHandler<T>
}

export interface RunParserInput<T extends string = string> {
  argv: NonNullable<Parameters<CAC['parse']>[0]>
  commands: Record<string, CommandDefinition<T>>
}
