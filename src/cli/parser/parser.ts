import { log } from '@clack/prompts'
import type { CAC } from 'cac'
import { cac } from 'cac'
import { handleCliError } from '../error-handler'
import type { CommandDefinition, RunParserInput } from './parser.types'
import { CliExitCode } from './parser.types'

const refuseTypo = (cli: CAC, message: string) => {
  log.error(message)
  cli.outputHelp()

  return CliExitCode.Failure
}

// cac hands a flag given twice over as a list, and turns `--no-<flag>` into false for any flag.
const findFlagTypo = ({ matchedCommand, options }: CAC) => {
  for (const { name, rawName } of matchedCommand?.options ?? []) {
    // the flag as it is typed, without the value it takes: `--runs` of `--runs <n>`
    const [flag = rawName] = rawName.split(' ')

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
    await cli.runMatchedCommand()

    return CliExitCode.Success
  } catch (error) {
    // A missing or surplus argument, or an unknown flag, is the person's typo, not a bug.
    if (error instanceof Error && error.name === 'CACError') {
      return refuseTypo(cli, error.message)
    }

    return handleCliError(error)
  }
}

function registerCommand<T extends string>(
  cli: CAC,
  name: string,
  { args, flags = [], handler }: CommandDefinition<T>
) {
  const usage = [name, ...args.map(argName => `<${argName}>`)].join(' ')
  const command = cli.command(usage)

  for (const { description, flag } of flags) {
    command.option(flag, description)
  }

  // cac hands over the declared arguments first, then every option it read.
  command.action(async (...values: unknown[]) => {
    const namedArgs = Object.fromEntries(
      args.map((argName, index) => [argName, `${values[index]}`])
    ) as Record<T, string> // `fromEntries` loses the names, which are the ones in `args`

    const givenOptions = Object.fromEntries(
      command.options
        .filter(({ name: optionName }) => optionName in cli.options)
        .map(({ name: optionName }) => [optionName, cli.options[optionName]])
    )

    await handler({ args: namedArgs, options: givenOptions })
  })
}

export async function runParser<T extends string>({
  argv,
  commands,
}: RunParserInput<T>): Promise<number> {
  const cli = cac('kannwas')

  for (const [name, definition] of Object.entries(commands)) {
    registerCommand(cli, name, definition)
  }

  cli.help()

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

  cli.outputHelp()

  return CliExitCode.Failure
}
