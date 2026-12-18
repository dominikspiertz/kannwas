import {
  cancelCommand,
  downCommand,
  runCommand,
  StatsView,
  showCommand,
  showCommandSchema,
  statsCommand,
  statsCommandSchema,
  ticketCommandSchema,
  upCommand,
} from '../components/daemon'
import { initCommand } from '../components/definition'
import { DoctorArea, doctorCommand, doctorCommandSchema } from '../components/doctor'
import { appCommandName, appVersion, findProjectDir, formatAlternatives } from '../shared/utils'
import { defineCommand, emptyCommandSchema, runParser } from './parser'

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: the command table is one literal, each name beside its flow
export const runCli = async () => {
  const currentDir = process.cwd()
  const foundProjectDir = await findProjectDir(currentDir)
  const projectDir = foundProjectDir ?? currentDir

  return await runParser({
    argv: Bun.argv,
    commands: {
      cancel: defineCommand({
        args: ['ticket'],
        description: 'Stop the live run and hold the ticket for a person',
        handler: async ({ ticket }) =>
          await cancelCommand({ projectDir, ticketExternalId: ticket }),
        schema: ticketCommandSchema,
      }),
      doctor: defineCommand({
        args: [],
        description: `Check the setup and say how to fix each problem; area: ${formatAlternatives(Object.values(DoctorArea))}`,
        flags: [{ description: 'Print the results as JSON', flag: '--json' }],
        handler: async values => await doctorCommand({ ...values, projectDir }),
        optionalArgs: ['area'],
        schema: doctorCommandSchema,
      }),
      down: defineCommand({
        args: [],
        description: 'Stop the daemon',
        handler: async () => await downCommand({ projectDir }),
        schema: emptyCommandSchema,
      }),
      init: defineCommand({
        args: [],
        description: `Set up .${appCommandName}/ for the board in this folder`,
        handler: async () => await initCommand({ now: Date.now(), projectDir: currentDir }),
        schema: emptyCommandSchema,
      }),
      run: defineCommand({
        args: ['ticket'],
        description: 'Start a stalled or held ticket again',
        handler: async ({ ticket }) => await runCommand({ projectDir, ticketExternalId: ticket }),
        schema: ticketCommandSchema,
      }),
      show: defineCommand({
        args: ['ticket'],
        description: 'Show where a ticket stands, why, and what happens next',
        flags: [{ description: 'Print the details as JSON', flag: '--json' }],
        handler: async ({ json, ticket }) =>
          await showCommand({ json, projectDir, ticketExternalId: ticket }),
        schema: showCommandSchema,
      }),
      stats: defineCommand({
        args: [],
        description: `Show what the agents did per stage and agent; view: ${formatAlternatives(Object.values(StatsView))}`,
        flags: [
          { description: 'Print the result as JSON', flag: '--json' },
          { description: 'Only this ticket, by its id on the board', flag: '--ticket <ticket>' },
          { description: 'Only this stage', flag: '--stage <stage>' },
          { description: 'Only this agent', flag: '--agent <agent>' },
          { description: 'Only this definition hash', flag: '--definition <hash>' },
          { description: 'Window back from now, e.g. 12h or 30d (7d)', flag: '--since <duration>' },
          { description: 'No time window', flag: '--all' },
          { description: 'View runs: only this outcome', flag: '--outcome <outcome>' },
          { description: 'View events: only this run, by its id', flag: '--run <run>' },
          { description: 'View events: tool_call, tool_denied or report', flag: '--kind <kind>' },
          { description: 'Views runs, events: at most this many (50)', flag: '--limit <count>' },
        ],
        handler: async values => await statsCommand({ ...values, projectDir }),
        optionalArgs: ['view'],
        schema: statsCommandSchema,
      }),
      up: defineCommand({
        args: [],
        description: 'Start the daemon and watch the board',
        handler: async () => await upCommand({ projectDir }),
        schema: emptyCommandSchema,
      }),
    },
    version: appVersion,
  })
}
