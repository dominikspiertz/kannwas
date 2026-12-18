import { log } from '@clack/prompts'
import type { CAC } from 'cac'
import { cac } from 'cac'
import { CliExitCode } from '../../shared/errors'
import { appCommandName, Separator } from '../../shared/utils'
import { handleCliError } from '../error-handler'
import { CommandInputError } from './parser.errors'
import type { CommandDefinition, CommandSchema, RunParserInput } from './parser.types'

const refuseTypo = (cli: CAC, message: string) => {
  log.error(message)
  cli.outputHelp()

  return CliExitCode.Failure
}

// cac hands a flag given twice over as a list, and turns `--no-<flag>` into false for any flag.
const findFlagTypo = ({ matchedCommand, options }: CAC) => {
  for (const { name, rawName } of matchedCommand?.options ?? []) {
    // the flag as it is typed, without the value it takes: `--runs` of `--runs <n>`
    const [flag = rawName] = rawName.split(Separator.Space)

    if (Array.isArray(options[name])) {
      return `Option \`${flag}\` is given more than once`
    }

    if (options[name] === false) {
      return `Unknown option \`${flag.replace('--', '--no-')}\``
    }
  }
}

const runMatchedCommand = async (cli: CAC) => {
  try {
    const exitCode = await cli.runMatchedCommand()

    return exitCode ?? CliExitCode.Success
  } catch (error) {
    // A missing or surplus argument, or an unknown flag, is the person's typo, not a bug.
    if (error instanceof Error && error.name === 'CACError') {
      return refuseTypo(cli, error.message)
    }

    return handleCliError(error)
  }
}

/**
 * Ties a command's schema to its handler, so the handler gets what the schema makes of the input.
 */
export const defineCommand =
  <S extends CommandSchema>({
    args,
    description,
    flags = [],
    handler,
    optionalArgs = [],
    schema,
  }: CommandDefinition<S>) =>
  (cli: CAC, name: string) => {
    const usage = [
      name,
      ...args.map(argName => `<${argName}>`),
      ...optionalArgs.map(argName => `[${argName}]`),
    ].join(Separator.Space)
    const command = cli.command(usage, description)

    for (const { description: flagDescription, flag } of flags) {
      command.option(flag, flagDescription)
    }

    // cac hands over the declared arguments first, then every option it read.
    command.action(async (...values: unknown[]) => {
      const namedArgs = Object.fromEntries(
        args.map((argName, index) => [argName, `${values[index]}`])
      )

      const givenOptionalArgs = Object.fromEntries(
        optionalArgs
          .map((argName, index) => [argName, values[args.length + index]])
          .filter(([, value]) => value !== undefined)
      )

      const givenOptions = Object.fromEntries(
        command.options
          .filter(({ name: optionName }) => optionName in cli.options)
          .map(({ name: optionName }) => [optionName, cli.options[optionName]])
      )

      const parseResult = schema.safeParse({ ...givenOptions, ...givenOptionalArgs, ...namedArgs })

      if (!parseResult.success) {
        throw new CommandInputError(parseResult.error)
      }

      return await handler(parseResult.data)
    })
  }

export async function runParser({ argv, commands, version }: RunParserInput): Promise<number> {
  const cli = cac(appCommandName)

  for (const [name, registerCommand] of Object.entries(commands)) {
    registerCommand(cli, name)
  }

  // cac lists a description only in the global help, so a command's own help gets it above the options.
  cli.help(sections => {
    const description = cli.matchedCommand?.description

    return description ? sections.toSpliced(-1, 0, { body: description }) : sections
  })
  // cac's own version flag prints the platform beside the version; this prints the version alone
  cli.option('--version', 'Display version number')

  const { options } = cli.parse(argv, { run: false })

  if (cli.matchedCommand) {
    const flagTypo = findFlagTypo(cli)

    if (flagTypo) {
      return refuseTypo(cli, flagTypo)
    }

    return await runMatchedCommand(cli)
  }

  if (options.help) {
    return CliExitCode.Success
  }

  if (options.version) {
    console.info(version)

    return CliExitCode.Success
  }

  cli.outputHelp()

  return CliExitCode.Failure
}
