import {
  cancelCommand,
  downCommand,
  runCommand,
  showCommand,
  upCommand,
} from '../components/daemon'
import { initCommand } from '../components/definition'
import { doctorCommand } from '../components/doctor'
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
      doctor: {
        args: [],
        flags: [{ description: 'Print the results as JSON', flag: '--json' }],
        handler: async ({ optionalArgs, options }) =>
          await doctorCommand({ optionalArgs, options, projectDir }),
        optionalArgs: ['area'],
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
      show: {
        args: ['ticket'],
        flags: [{ description: 'Print the details as JSON', flag: '--json' }],
        handler: async ({ args, options }) =>
          await showCommand({ options, projectDir, ticketExternalId: args.ticket }),
      },
      up: {
        args: [],
        handler: async () => await upCommand({ projectDir }),
      },
    },
  })
}
