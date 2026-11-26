import { log } from '@clack/prompts'
import type { CAC } from 'cac'
import { cac } from 'cac'
import { handleCliError } from '../error-handler'
import type { CommandDefinition, RunParserInput } from './parser.types'
import { CliExitCode } from './parser.types'

const runMatchedCommand = async (cli: CAC) => {
  try {
    await cli.runMatchedCommand()

    return CliExitCode.Success
  } catch (error) {
    // A missing or surplus argument is the person's typo, not a bug.
    if (error instanceof Error && error.name === 'CACError') {
      log.error(error.message)
      cli.outputHelp()

      return CliExitCode.Failure
    }

    return handleCliError(error)
  }
}

function registerCommand<T extends string>(
  cli: CAC,
  name: string,
  { args, handler }: CommandDefinition<T>
) {
  const usage = [name, ...args.map(argName => `<${argName}>`)].join(' ')

  // cac hands over the declared arguments first, then its own options, which a handler never sees.
  cli.command(usage).action(async (...values: unknown[]) => {
    const namedArgs = Object.fromEntries(
      args.map((argName, index) => [argName, `${values[index]}`])
    ) as Record<T, string> // `fromEntries` loses the names, which are the ones in `args`

    await handler({ args: namedArgs })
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
    return await runMatchedCommand(cli)
  }

  if (options.help) {
    return CliExitCode.Success
  }

  cli.outputHelp()

  return CliExitCode.Failure
}
