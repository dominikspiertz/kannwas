import { describe, expect, it } from 'bun:test'
import { AppError } from '../../../shared/errors'
import { DaemonUnavailableError } from './daemon.errors'
import { DaemonProblem } from './daemon.types'

describe('daemon.errors', () => {
  describe('DaemonUnavailableError', () => {
    const storeLocation = '/project/.kannwas/project.db'

    it.each([
      [
        'a store another process holds',
        { problem: DaemonProblem.StoreLocked, storeLocation },
        'Another process holds the store (/project/.kannwas/project.db). Only one "kannwas up" runs per project, so stop the other one first.',
      ],
      [
        'a store that is gone',
        { problem: DaemonProblem.StoreMissing, storeLocation },
        'There is no store at /project/.kannwas/project.db. Restore it from a backup, or move the config aside and run "kannwas init" again.',
      ],
      [
        'a store that cannot be used',
        {
          cause: new Error('no such table: ticket'),
          problem: DaemonProblem.StoreUnusable,
          storeLocation,
        },
        'Kannwas cannot use its store (/project/.kannwas/project.db): no such table: ticket. The file may be damaged or belong to another version of Kannwas.',
      ],
    ])('says what is wrong for %s', (_description, unavailableDaemon, expectedMessage) => {
      const error = new DaemonUnavailableError(unavailableDaemon)
      expect(error.message).toBe(expectedMessage)
    })

    it('is an AppError', () => {
      const error = new DaemonUnavailableError({
        problem: DaemonProblem.StoreLocked,
        storeLocation,
      })
      expect(error).toBeInstanceOf(AppError)
    })
  })
})
