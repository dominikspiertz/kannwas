import { describe, expect, it, spyOn } from 'bun:test'
import * as ClackPrompts from '@clack/prompts'
import { AppError } from '../../shared/errors'
import { runParser } from './parser'
import { CliExitCode } from './parser.types'

const argvPrefix = ['bun', 'kannwas']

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

      expect(handler).toHaveBeenCalledWith({ args: { ticket: 'TASK-7' } })
    })

    it('keeps an argument that looks like a number as the text it was typed as', async () => {
      const handler = spyOn({ run: async () => undefined }, 'run')
      const commands = { run: { args: ['ticket'], handler } }

      await runParser({ argv: [...argvPrefix, 'run', '007'], commands })

      expect(handler).toHaveBeenCalledWith({ args: { ticket: '007' } })
    })

    it('fails without running the handler when an argument is missing', async () => {
      spyOn(ClackPrompts.log, 'error').mockReturnValueOnce()
      spyOn(console, 'info').mockReturnValueOnce()
      const handler = spyOn({ run: async () => undefined }, 'run')
      const commands = { run: { args: ['ticket'], handler } }

      const exitCode = await runParser({ argv: [...argvPrefix, 'run'], commands })

      expect([exitCode, handler.mock.calls.length]).toEqual([CliExitCode.Failure, 0])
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
