import { describe, expect, it } from 'bun:test'
import { AppError } from '../../../shared/errors'
import { foreignValue } from '../../../shared/utils/testing/foreign-value'
import { DaemonUnavailableError } from './daemon.errors'
import { DaemonProblem } from './daemon.types'

describe('daemon.errors', () => {
  describe('DaemonUnavailableError', () => {
    const storeLocation = '/project/.kannwas/project.db'

    it.each([
      [
        'a store another process holds',
        { problem: DaemonProblem.StoreLocked, storeLocation },
        'Another process holds the store (/project/.kannwas/project.db). If another "kannwas up" runs for this project, stop it first.',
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
      [
        'a store with no definition to run',
        { problem: DaemonProblem.NoDefinition },
        'The store holds no definition that this version can read. Run "kannwas init" again, or restore the store from a backup.',
      ],
      [
        'a lock that was taken over',
        { problem: DaemonProblem.LockLost },
        'Another "kannwas up" took over the lock of this project while this one was not renewing it. This one stops.',
      ],
    ])('says what is wrong for %s', (_description, unavailableDaemon, expectedMessage) => {
      const error = new DaemonUnavailableError(unavailableDaemon)
      expect(error.message).toBe(expectedMessage)
    })

    it('hands back a value outside the known set unchanged', () => {
      const foreignInput = { problem: foreignValue } as never

      const foreignResult = DaemonUnavailableError.describe(foreignInput)

      expect(foreignResult).toBe(foreignInput)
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
