import { describe, expect, it, spyOn } from 'bun:test'
import * as ClackPrompts from '@clack/prompts'
import { AppError, CliExitCode } from '../../shared/errors'
import { runParser } from './parser'

const argvPrefix = ['bun', 'kannwas']

const showFlags = [{ description: 'Print JSON', flag: '--json' }]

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
      const commands = { init: { args: [], handler: async () => undefined } }

      const exitCode = await runParser({ argv: [...argvPrefix, 'init'], commands })

      expect(exitCode).toBe(CliExitCode.Success)
    })

    it('fails when the command ends with an operational error', async () => {
      spyOn(ClackPrompts.log, 'error').mockReturnValueOnce()
      const failingInit = spyOn({ run: async () => undefined }, 'run')
      failingInit.mockRejectedValueOnce(new AppError('not-ready', 'The board is not ready.'))
      const commands = { init: { args: [], handler: failingInit } }

      const exitCode = await runParser({ argv: [...argvPrefix, 'init'], commands })

      expect(exitCode).toBe(CliExitCode.Failure)
    })

    it('does not hide an error that is a bug', async () => {
      const brokenInit = spyOn({ run: async () => undefined }, 'run')
      brokenInit.mockRejectedValueOnce(new TypeError('undefined is not a function'))
      const commands = { init: { args: [], handler: brokenInit } }

      const runBrokenCommand = runParser({ argv: [...argvPrefix, 'init'], commands })

      await expect(runBrokenCommand).rejects.toThrow(TypeError)
    })

    it('runs only the handler that matches', async () => {
      const runOther = spyOn({ run: async () => undefined }, 'run')
      const commands = {
        init: { args: [], handler: async () => undefined },
        other: { args: [], handler: runOther },
      }

      await runParser({ argv: [...argvPrefix, 'init'], commands })

      expect(runOther).not.toHaveBeenCalled()
    })

    it('hands the handler the arguments the command declares, by name', async () => {
      const handler = spyOn({ run: async () => undefined }, 'run')
      const commands = { run: { args: ['ticket'], handler } }

      await runParser({ argv: [...argvPrefix, 'run', 'TASK-7'], commands })

      expect(handler).toHaveBeenCalledWith({
        args: { ticket: 'TASK-7' },
        optionalArgs: {},
        options: {},
      })
    })

    it('keeps an argument that looks like a number as the text it was typed as', async () => {
      const handler = spyOn({ run: async () => undefined }, 'run')
      const commands = { run: { args: ['ticket'], handler } }

      await runParser({ argv: [...argvPrefix, 'run', '007'], commands })

      expect(handler).toHaveBeenCalledWith({
        args: { ticket: '007' },
        optionalArgs: {},
        options: {},
      })
    })

    it('hands the handler an optional argument the person gave, by name', async () => {
      const handler = spyOn({ run: async () => undefined }, 'run')
      const commands = { doctor: { args: [], handler, optionalArgs: ['area'] } }

      await runParser({ argv: [...argvPrefix, 'doctor', 'agents'], commands })

      expect(handler).toHaveBeenCalledWith({
        args: {},
        optionalArgs: { area: 'agents' },
        options: {},
      })
    })

    it('leaves out an optional argument the person did not give', async () => {
      const handler = spyOn({ run: async () => undefined }, 'run')
      const commands = { doctor: { args: [], handler, optionalArgs: ['area'] } }

      await runParser({ argv: [...argvPrefix, 'doctor'], commands })

      expect(handler).toHaveBeenCalledWith({ args: {}, optionalArgs: {}, options: {} })
    })

    it('fails with the exit code the handler returns', async () => {
      const commands = { doctor: { args: [], handler: async () => CliExitCode.Failure } }

      const exitCode = await runParser({ argv: [...argvPrefix, 'doctor'], commands })

      expect(exitCode).toBe(CliExitCode.Failure)
    })

    it('hands the handler the flags the person gave, by name', async () => {
      const handler = spyOn({ run: async () => undefined }, 'run')
      const commands = { show: { args: ['ticket'], flags: showFlags, handler } }

      await runParser({
        argv: [...argvPrefix, 'show', 'TASK-7', '--json'],
        commands,
      })

      expect(handler).toHaveBeenCalledWith({
        args: { ticket: 'TASK-7' },
        optionalArgs: {},
        options: { json: true },
      })
    })

    it('leaves out a flag the person did not give', async () => {
      const handler = spyOn({ run: async () => undefined }, 'run')
      const commands = { show: { args: ['ticket'], flags: showFlags, handler } }

      await runParser({ argv: [...argvPrefix, 'show', 'TASK-7'], commands })

      expect(handler).toHaveBeenCalledWith({
        args: { ticket: 'TASK-7' },
        optionalArgs: {},
        options: {},
      })
    })

    it.each(typos)('fails when %s', async (_, words) => {
      spyOn(ClackPrompts.log, 'error').mockReturnValueOnce()
      spyOn(console, 'info').mockReturnValueOnce()
      const commands = {
        run: { args: ['ticket'], handler: async () => undefined },
        show: { args: ['ticket'], flags: showFlags, handler: async () => undefined },
      }

      const exitCode = await runParser({ argv: [...argvPrefix, ...words], commands })

      expect(exitCode).toBe(CliExitCode.Failure)
    })

    it.each(typos)('does not run the handler when %s', async (_, words) => {
      spyOn(ClackPrompts.log, 'error').mockReturnValueOnce()
      spyOn(console, 'info').mockReturnValueOnce()
      const handler = spyOn({ run: async () => undefined }, 'run')
      const commands = {
        run: { args: ['ticket'], handler },
        show: { args: ['ticket'], flags: showFlags, handler },
      }

      await runParser({ argv: [...argvPrefix, ...words], commands })

      expect(handler).not.toHaveBeenNthCalledWith(1, expect.anything())
    })

    it.each([
      ['given twice', ['--json', '--json'], 'Option `--json` is given more than once'],
      ['negated', ['--no-json'], 'Unknown option `--no-json`'],
    ])('tells the person about a switch %s', async (_, flags, message) => {
      const logError = spyOn(ClackPrompts.log, 'error').mockReturnValueOnce()
      spyOn(console, 'info').mockReturnValueOnce()
      const commands = {
        show: { args: ['ticket'], flags: showFlags, handler: async () => undefined },
      }

      await runParser({ argv: [...argvPrefix, 'show', 'TASK-7', ...flags], commands })

      expect(logError).toHaveBeenNthCalledWith(1, message)
    })

    it('fails for a command it does not know', async () => {
      spyOn(console, 'info').mockReturnValueOnce()

      const exitCode = await runParser({ argv: [...argvPrefix, 'nope'], commands: {} })

      expect(exitCode).toBe(CliExitCode.Failure)
    })

    it('prints the help for a command it does not know', async () => {
      const print = spyOn(console, 'info').mockReturnValueOnce()

      await runParser({ argv: [...argvPrefix, 'nope'], commands: {} })

      expect(print).toHaveBeenCalledWith(expect.stringContaining('Usage:'))
    })

    it('succeeds for --help without running a handler', async () => {
      spyOn(console, 'info').mockReturnValueOnce()

      const exitCode = await runParser({ argv: [...argvPrefix, '--help'], commands: {} })

      expect(exitCode).toBe(CliExitCode.Success)
    })
  })
})
