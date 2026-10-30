import { describe, expect, it, spyOn } from 'bun:test'
import * as ClackPrompts from '@clack/prompts'
import { AppError } from '../../shared/errors'
import { runParser } from './parser'
import { CliExitCode } from './parser.types'

const exitCodeOfHandler = 7
const argvPrefix = ['bun', 'kannwas']

describe('parser', () => {
  describe('runParser', () => {
    it('runs the handler of the command it is given and returns its exit code', async () => {
      const commands = { init: async () => exitCodeOfHandler }

      const exitCode = await runParser({ argv: [...argvPrefix, 'init'], commands })

      expect(exitCode).toBe(exitCodeOfHandler)
    })

    it('fails when the command ends with an operational error', async () => {
      spyOn(ClackPrompts.log, 'error').mockReturnValueOnce()
      const failingInit = spyOn({ run: async () => CliExitCode.Success }, 'run')
      failingInit.mockRejectedValueOnce(new AppError('not-ready', 'The board is not ready.'))
      const commands = { init: failingInit }

      const exitCode = await runParser({ argv: [...argvPrefix, 'init'], commands })

      expect(exitCode).toBe(CliExitCode.Failure)
    })

    it('does not hide an error that is a bug', async () => {
      const brokenInit = spyOn({ run: async () => CliExitCode.Success }, 'run')
      brokenInit.mockRejectedValueOnce(new TypeError('undefined is not a function'))
      const commands = { init: brokenInit }

      const runBrokenCommand = runParser({ argv: [...argvPrefix, 'init'], commands })

      await expect(runBrokenCommand).rejects.toThrow(TypeError)
    })

    it('runs only the handler that matches', async () => {
      const runOther = spyOn({ run: async () => CliExitCode.Success }, 'run')
      const commands = { init: async () => CliExitCode.Success, other: runOther }

      await runParser({ argv: [...argvPrefix, 'init'], commands })

      expect(runOther).not.toHaveBeenCalled()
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
