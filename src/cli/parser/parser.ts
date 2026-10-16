import { cac } from 'cac'
import type { RunParserInput } from './parser.types'
import { CliExitCode } from './parser.types'

export const runParser = async ({ argv, commands }: RunParserInput): Promise<number> => {
  const cli = cac('kannwas')

  for (const [name, handler] of Object.entries(commands)) {
    cli.command(name).action(handler)
  }

  cli.help()

  const { options } = cli.parse(argv, { run: false })

  if (cli.matchedCommand) {
    const exitCode = await cli.runMatchedCommand()

    return exitCode
  }

  if (options.help) {
    return CliExitCode.Success
  }

  cli.outputHelp()

  return CliExitCode.Failure
}
