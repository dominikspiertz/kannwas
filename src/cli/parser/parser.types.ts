import type { CAC } from 'cac'
import type { CliExitCode } from '../../shared/errors'

export interface CommandHandlerInput<T extends string = string, O extends string = string> {
  /**
   * The values of the arguments the command declares, by the name it gave each.
   */
  args: Record<T, string>
  /**
   * The values of the optional arguments a person gave, by the name the command gave each.
   */
  optionalArgs: Partial<Record<O, string>>
  options: Record<string, unknown>
}

export interface CommandFlag {
  description: string
  flag: string
}

/**
 * What a command returns to end with an exit code other than success. A command that returns
 * nothing succeeds.
 */
export type CommandHandler<T extends string = string, O extends string = string> = (
  input: CommandHandlerInput<T, O>
  // biome-ignore lint/suspicious/noConfusingVoidType: a handler that ends without a code succeeds, and `undefined` does not accept the `void` the other handlers return
) => Promise<CliExitCode | void>

export interface CommandDefinition<T extends string = string, O extends string = string> {
  /**
   * The names of the arguments a person must give after the command name, in order. A command
   * with none declares an empty list.
   */
  args: T[]
  /**
   * The names of the arguments a person may give after the required ones, in order.
   */
  optionalArgs?: O[]
  flags?: CommandFlag[]
  handler: CommandHandler<T, O>
}

export interface RunParserInput<T extends string = string, O extends string = string> {
  argv: NonNullable<Parameters<CAC['parse']>[0]>
  commands: Record<string, CommandDefinition<T, O>>
}
