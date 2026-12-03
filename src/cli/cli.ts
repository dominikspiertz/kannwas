import {
  cancelCommand,
  downCommand,
  runCommand,
  showCommand,
  showCommandSchema,
  statsCommand,
  statsCommandSchema,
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
      stats: defineCommand({
        args: [],
        flags: [
          { description: 'Print the counts as JSON', flag: '--json' },
          {
            description: 'Only runs of this ticket, by its id on the board',
            flag: '--ticket <ticket>',
          },
          { description: 'Only runs in this stage', flag: '--stage <stage>' },
          { description: 'Only runs of this agent', flag: '--agent <agent>' },
          { description: 'Only runs under this definition hash', flag: '--definition <hash>' },
          {
            description: 'Only runs that started within this long, such as 12h or 30d. Default: 7d',
            flag: '--since <duration>',
          },
          { description: 'Runs of all time, without the 7d window', flag: '--all' },
        ],
        handler: async values => await statsCommand({ ...values, projectDir }),
        schema: statsCommandSchema,
      }),
      up: defineCommand({
        args: [],
        handler: async () => await upCommand({ projectDir }),
        schema: emptyCommandSchema,
      }),
    },
  })
}
