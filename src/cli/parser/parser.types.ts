import type { CAC } from 'cac'
import type { z } from 'zod'
import type { CliExitCode } from '../../shared/errors'

/**
 * What a command accepts: its arguments, its optional arguments and its flags, each under the key
 * its handler reads it by.
 */
export type CommandSchema = z.ZodObject

/**
 * What a command returns to end with an exit code other than success. A command that returns
 * nothing succeeds.
 */
export type CommandHandler<S extends CommandSchema> = (
  input: z.output<S>
  // biome-ignore lint/suspicious/noConfusingVoidType: a handler that ends without a code succeeds, and `undefined` does not accept the `void` the other handlers return
) => Promise<CliExitCode | void>

export interface CommandFlag {
  description: string
  flag: string
}

export interface CommandDefinition<S extends CommandSchema> {
  /**
   * The keys of the schema a person must give after the command name, in order. A command with
   * none declares an empty list.
   */
  args: Extract<keyof z.input<S>, string>[]
  description: string
  flags?: CommandFlag[]
  handler: CommandHandler<S>
  /**
   * The keys of the schema a person may give after the required ones, in order.
   */
  optionalArgs?: Extract<keyof z.input<S>, string>[]
  /**
   * Checks what the person typed. The handler gets its output, so a wrong value never reaches it.
   */
  schema: S
}

/**
 * A command with its schema and handler tied together, ready for the parser to register.
 */
export type CommandRegistration = (cli: CAC, name: string) => void

export interface RunParserInput {
  argv: NonNullable<Parameters<CAC['parse']>[0]>
  commands: Record<string, CommandRegistration>
  /**
   * What `--version` prints.
   */
  version: string
}
