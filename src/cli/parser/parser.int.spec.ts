import { describe, expect, it, spyOn } from 'bun:test'
import * as ClackPrompts from '@clack/prompts'
import { z } from 'zod'
import { AppError, CliExitCode } from '../../shared/errors'
import { defineCommand, runParser } from './parser'
import { emptyCommandSchema } from './parser-schema'

const argvPrefix = ['bun', 'kannwas']

const version = '1.2.3'

const description = 'Runs the command'

const showFlags = [{ description: 'Print JSON', flag: '--json' }]

const ticketSchema = z.object({ ticket: z.string() })

const areaSchema = z.object({ area: z.enum(['agents']).optional() })

const showSchema = ticketSchema.extend({ json: z.boolean().default(false) })

const typos: [string, string[]][] = [
  ['an argument is missing', ['run']],
  ['a flag is not one the command declares', ['show', 'TASK-7', '--follow']],
  ['a switch is given a value', ['show', 'TASK-7', '--json=yes']],
  ['a switch is given twice', ['show', 'TASK-7', '--json', '--json']],
  ['a switch is negated', ['show', 'TASK-7', '--no-json']],
]

describe('parser', () => {
  describe('runParser', () => {
    it('succeeds when the handler of the command it is given finishes', async () => {
      const commands = {
        init: defineCommand({
          args: [],
          description,
          handler: async () => undefined,
          schema: emptyCommandSchema,
        }),
      }

      const exitCode = await runParser({ argv: [...argvPrefix, 'init'], commands, version })

      expect(exitCode).toBe(CliExitCode.Success)
    })

    it('fails when the command ends with an operational error', async () => {
      spyOn(ClackPrompts.log, 'error').mockReturnValueOnce()
      const commands = {
        init: defineCommand({
          args: [],
          description,
          handler: () => Promise.reject(new AppError('not-ready', 'The board is not ready.')),
          schema: emptyCommandSchema,
        }),
      }

      const exitCode = await runParser({ argv: [...argvPrefix, 'init'], commands, version })

      expect(exitCode).toBe(CliExitCode.Failure)
    })

    it('does not hide an error that is a bug', async () => {
      const commands = {
        init: defineCommand({
          args: [],
          description,
          handler: () => Promise.reject(new TypeError('undefined is not a function')),
          schema: emptyCommandSchema,
        }),
      }

      const runBrokenCommand = runParser({ argv: [...argvPrefix, 'init'], commands, version })

      await expect(runBrokenCommand).rejects.toThrow(TypeError)
    })

    it('runs only the handler that matches', async () => {
      const runOther = spyOn({ run: async () => undefined }, 'run')
      const commands = {
        init: defineCommand({
          args: [],
          description,
          handler: async () => undefined,
          schema: emptyCommandSchema,
        }),
        other: defineCommand({
          args: [],
          description,
          handler: runOther,
          schema: emptyCommandSchema,
        }),
      }

      await runParser({ argv: [...argvPrefix, 'init'], commands, version })

      expect(runOther).not.toHaveBeenCalled()
    })

    it('hands the handler the arguments the command declares, by name', async () => {
      const handler = spyOn({ run: async () => undefined }, 'run')
      const commands = {
        run: defineCommand({ args: ['ticket'], description, handler, schema: ticketSchema }),
      }

      await runParser({ argv: [...argvPrefix, 'run', 'TASK-7'], commands, version })

      expect(handler).toHaveBeenCalledWith({ ticket: 'TASK-7' })
    })

    it('keeps an argument that looks like a number as the text it was typed as', async () => {
      const handler = spyOn({ run: async () => undefined }, 'run')
      const commands = {
        run: defineCommand({ args: ['ticket'], description, handler, schema: ticketSchema }),
      }

      await runParser({ argv: [...argvPrefix, 'run', '007'], commands, version })

      expect(handler).toHaveBeenCalledWith({ ticket: '007' })
    })

    it('hands the handler an optional argument the person gave, by name', async () => {
      const handler = spyOn({ run: async () => undefined }, 'run')
      const commands = {
        doctor: defineCommand({
          args: [],
          description,
          handler,
          optionalArgs: ['area'],
          schema: z.object({ area: z.string().optional() }),
        }),
      }

      await runParser({ argv: [...argvPrefix, 'doctor', 'agents'], commands, version })

      expect(handler).toHaveBeenCalledWith({ area: 'agents' })
    })

    it('leaves out an optional argument the person did not give', async () => {
      const handler = spyOn({ run: async () => undefined }, 'run')
      const commands = {
        doctor: defineCommand({
          args: [],
          description,
          handler,
          optionalArgs: ['area'],
          schema: z.object({ area: z.string().optional() }),
        }),
      }

      await runParser({ argv: [...argvPrefix, 'doctor'], commands, version })

      expect(handler).toHaveBeenCalledWith({})
    })

    it('fails with the exit code the handler returns', async () => {
      const commands = {
        doctor: defineCommand({
          args: [],
          description,
          handler: async () => CliExitCode.Failure,
          schema: emptyCommandSchema,
        }),
      }

      const exitCode = await runParser({ argv: [...argvPrefix, 'doctor'], commands, version })

      expect(exitCode).toBe(CliExitCode.Failure)
    })

    it('hands the handler the flags the person gave, by name', async () => {
      const handler = spyOn({ run: async () => undefined }, 'run')
      const commands = {
        show: defineCommand({
          args: ['ticket'],
          description,
          flags: showFlags,
          handler,
          schema: showSchema,
        }),
      }

      await runParser({
        argv: [...argvPrefix, 'show', 'TASK-7', '--json'],
        commands,
        version,
      })

      expect(handler).toHaveBeenCalledWith({ json: true, ticket: 'TASK-7' })
    })

    it('gives a flag the person did not give the default its schema names', async () => {
      const handler = spyOn({ run: async () => undefined }, 'run')
      const commands = {
        show: defineCommand({
          args: ['ticket'],
          description,
          flags: showFlags,
          handler,
          schema: showSchema,
        }),
      }

      await runParser({ argv: [...argvPrefix, 'show', 'TASK-7'], commands, version })

      expect(handler).toHaveBeenCalledWith({ json: false, ticket: 'TASK-7' })
    })

    it.each(typos)('fails when %s', async (_, words) => {
      spyOn(ClackPrompts.log, 'error').mockReturnValueOnce()
      spyOn(console, 'info').mockReturnValueOnce()
      const commands = {
        run: defineCommand({
          args: ['ticket'],
          description,
          handler: async () => undefined,
          schema: ticketSchema,
        }),
        show: defineCommand({
          args: ['ticket'],
          description,
          flags: showFlags,
          handler: async () => undefined,
          schema: showSchema,
        }),
      }

      const exitCode = await runParser({ argv: [...argvPrefix, ...words], commands, version })

      expect(exitCode).toBe(CliExitCode.Failure)
    })

    it.each(typos)('does not run the handler when %s', async (_, words) => {
      spyOn(ClackPrompts.log, 'error').mockReturnValueOnce()
      spyOn(console, 'info').mockReturnValueOnce()
      const handler = spyOn({ run: async () => undefined }, 'run')
      const commands = {
        run: defineCommand({ args: ['ticket'], description, handler, schema: ticketSchema }),
        show: defineCommand({
          args: ['ticket'],
          description,
          flags: showFlags,
          handler,
          schema: showSchema,
        }),
      }

      await runParser({ argv: [...argvPrefix, ...words], commands, version })

      expect(handler).not.toHaveBeenCalled()
    })

    it.each([
      ['given twice', ['--json', '--json'], 'Option `--json` is given more than once'],
      ['negated', ['--no-json'], 'Unknown option `--no-json`'],
    ])('tells the person about a switch %s', async (_, flags, message) => {
      const logError = spyOn(ClackPrompts.log, 'error').mockReturnValueOnce()
      spyOn(console, 'info').mockReturnValueOnce()
      const commands = {
        show: defineCommand({
          args: ['ticket'],
          description,
          flags: showFlags,
          handler: async () => undefined,
          schema: showSchema,
        }),
      }

      await runParser({ argv: [...argvPrefix, 'show', 'TASK-7', ...flags], commands, version })

      expect(logError).toHaveBeenNthCalledWith(1, message)
    })

    it('tells the person what their schema says about a value it refuses', async () => {
      const logError = spyOn(ClackPrompts.log, 'error').mockReturnValueOnce()
      const commands = {
        doctor: defineCommand({
          args: [],
          description,
          handler: async () => undefined,
          optionalArgs: ['area'],
          schema: z.object({
            area: z.enum(['agents'], { error: () => 'No such area.' }).optional(),
          }),
        }),
      }

      await runParser({ argv: [...argvPrefix, 'doctor', 'nope'], commands, version })

      expect(logError).toHaveBeenNthCalledWith(1, 'No such area.')
    })

    it('fails when the schema refuses a value', async () => {
      spyOn(ClackPrompts.log, 'error').mockReturnValueOnce()
      const commands = {
        doctor: defineCommand({
          args: [],
          description,
          handler: async () => undefined,
          optionalArgs: ['area'],
          schema: areaSchema,
        }),
      }

      const exitCode = await runParser({
        argv: [...argvPrefix, 'doctor', 'nope'],
        commands,
        version,
      })

      expect(exitCode).toBe(CliExitCode.Failure)
    })

    it('does not run the handler when the schema refuses a value', async () => {
      spyOn(ClackPrompts.log, 'error').mockReturnValueOnce()
      const handler = spyOn({ run: async () => undefined }, 'run')
      const commands = {
        doctor: defineCommand({
          args: [],
          description,
          handler,
          optionalArgs: ['area'],
          schema: areaSchema,
        }),
      }

      await runParser({ argv: [...argvPrefix, 'doctor', 'nope'], commands, version })

      expect(handler).not.toHaveBeenCalled()
    })

    it('fails for a command it does not know', async () => {
      spyOn(console, 'info').mockReturnValueOnce()

      const exitCode = await runParser({ argv: [...argvPrefix, 'nope'], commands: {}, version })

      expect(exitCode).toBe(CliExitCode.Failure)
    })

    it('prints the help for a command it does not know', async () => {
      const print = spyOn(console, 'info').mockReturnValueOnce()

      await runParser({ argv: [...argvPrefix, 'nope'], commands: {}, version })

      expect(print).toHaveBeenCalledWith(expect.stringContaining('Usage:'))
    })

    it('succeeds for --help without running a handler', async () => {
      spyOn(console, 'info').mockReturnValueOnce()

      const exitCode = await runParser({ argv: [...argvPrefix, '--help'], commands: {}, version })

      expect(exitCode).toBe(CliExitCode.Success)
    })

    it('succeeds for --version without running a handler', async () => {
      spyOn(console, 'info').mockReturnValueOnce()

      const exitCode = await runParser({
        argv: [...argvPrefix, '--version'],
        commands: {},
        version,
      })

      expect(exitCode).toBe(CliExitCode.Success)
    })

    it('prints only the version for --version', async () => {
      const print = spyOn(console, 'info').mockReturnValueOnce()

      await runParser({ argv: [...argvPrefix, '--version'], commands: {}, version })

      expect(print).toHaveBeenNthCalledWith(1, version)
    })
  })
})
