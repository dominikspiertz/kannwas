import { log } from '@clack/prompts'
import { cac } from 'cac'
import { handleCliError } from '../error-handler'
import type { RunParserInput } from './parser.types'
import { CliExitCode } from './parser.types'

const runMatchedCommand = async (cli: ReturnType<typeof cac>) => {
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

export const runParser = async ({ argv, commands }: RunParserInput): Promise<number> => {
  const cli = cac('kannwas')

  for (const [name, handler] of Object.entries(commands)) {
    cli.command(name).action(handler)
  }

  cli.help()

  const { options } = cli.parse(argv, { run: false })

  if (cli.matchedCommand) {
    const exitCode = await runMatchedCommand(cli)

    return exitCode
  }

  if (options.help) {
    return CliExitCode.Success
  }

  cli.outputHelp()

  return CliExitCode.Failure
}
