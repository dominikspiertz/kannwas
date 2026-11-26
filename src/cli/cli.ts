import { cancelCommand, downCommand, runCommand, upCommand } from '../components/daemon'
import { initCommand } from '../components/definition'
import { runParser } from './parser'

export const runCli = async () => {
  const projectDir = process.cwd()

  return await runParser({
    argv: Bun.argv,
    commands: {
      cancel: {
        args: ['ticket'],
        handler: async ({ args }) =>
          await cancelCommand({
            projectDir,
            ticketExternalId: args.ticket,
          }),
      },
      down: {
        args: [],
        handler: async () => await downCommand({ projectDir }),
      },
      init: {
        args: [],
        handler: async () => await initCommand({ now: Date.now(), projectDir }),
      },
      run: {
        args: ['ticket'],
        handler: async ({ args }) =>
          await runCommand({ projectDir, ticketExternalId: args.ticket }),
      },
      up: {
        args: [],
        handler: async () => await upCommand({ projectDir }),
      },
    },
  })
}
