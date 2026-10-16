import { cac } from 'cac'
import type { RunCliInput } from './parser.types'
import { CliExitCode } from './parser.types'

export const runCli = async ({ argv, commands }: RunCliInput): Promise<number> => {
  const cli = cac('kannwas')

  for (const [name, handler] of Object.entries(commands)) {
    cli.command(name).action(handler)
  }

  cli.help()

  const { options } = cli.parse(argv, { run: false })

  if (cli.matchedCommand) {
    return await cli.runMatchedCommand()
  }

  if (options.help) {
    return CliExitCode.Success
  }

  cli.outputHelp()

  return CliExitCode.Failure
}
