import { describe, expect, it, spyOn } from 'bun:test'
import * as ClackPrompts from '@clack/prompts'
import { AppError } from '../../shared/errors'
import { CliExitCode } from '../parser/parser.types'
import { handleCliError } from './error-handler'

describe('error-handler', () => {
  describe('handleCliError', () => {
    it('tells the person what went wrong with an operational error', () => {
      spyOn(ClackPrompts.log, 'error').mockReturnValueOnce()

      handleCliError(new AppError('not-ready', 'The board is not ready.'))

      expect(ClackPrompts.log.error).toHaveBeenNthCalledWith(1, 'The board is not ready.')
    })

    it('fails with an operational error', () => {
      spyOn(ClackPrompts.log, 'error').mockReturnValueOnce()

      const exitCode = handleCliError(new AppError('not-ready', 'The board is not ready.'))

      expect(exitCode).toBe(CliExitCode.Failure)
    })

    it('rethrows a catastrophic error', () => {
      const catastrophicError = new AppError('broken', 'It broke.', { isCatastrophic: true })

      const handleCatastrophicError = () => handleCliError(catastrophicError)

      expect(handleCatastrophicError).toThrow(catastrophicError)
    })

    it('rethrows an error that is not an AppError', () => {
      const bug = new TypeError('undefined is not a function')

      const handleBug = () => handleCliError(bug)

      expect(handleBug).toThrow(bug)
    })
  })
})
