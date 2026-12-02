import {
  cancelCommand,
  downCommand,
  runCommand,
  showCommand,
  showCommandSchema,
  ticketCommandSchema,
  upCommand,
} from '../components/daemon'
import { initCommand } from '../components/definition'
import { doctorCommand, doctorCommandSchema } from '../components/doctor'
import { defineCommand, emptyCommandSchema, runParser } from './parser'

export const runCli = async () => {
  const projectDir = process.cwd()

  return await runParser({
    argv: Bun.argv,
    commands: {
      cancel: defineCommand({
        args: ['ticket'],
        handler: async ({ ticket }) =>
          await cancelCommand({ projectDir, ticketExternalId: ticket }),
        schema: ticketCommandSchema,
      }),
      doctor: defineCommand({
        args: [],
        flags: [{ description: 'Print the results as JSON', flag: '--json' }],
        handler: async values => await doctorCommand({ ...values, projectDir }),
        optionalArgs: ['area'],
        schema: doctorCommandSchema,
      }),
      down: defineCommand({
        args: [],
        handler: async () => await downCommand({ projectDir }),
        schema: emptyCommandSchema,
      }),
      init: defineCommand({
        args: [],
        handler: async () => await initCommand({ now: Date.now(), projectDir }),
        schema: emptyCommandSchema,
      }),
      run: defineCommand({
        args: ['ticket'],
        handler: async ({ ticket }) => await runCommand({ projectDir, ticketExternalId: ticket }),
        schema: ticketCommandSchema,
      }),
      show: defineCommand({
        args: ['ticket'],
        flags: [{ description: 'Print the details as JSON', flag: '--json' }],
        handler: async ({ json, ticket }) =>
          await showCommand({ json, projectDir, ticketExternalId: ticket }),
        schema: showCommandSchema,
      }),
      up: defineCommand({
        args: [],
        handler: async () => await upCommand({ projectDir }),
        schema: emptyCommandSchema,
      }),
    },
  })
}
