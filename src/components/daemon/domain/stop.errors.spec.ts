import { describe, expect, it } from 'bun:test'
import { AppError } from '../../../shared/errors'
import { foreignValue } from '../../../shared/utils/testing/foreign-value'
import { createTestDaemon } from '../data-access/daemon.fixtures'
import { DaemonStopProblem } from './daemon.types'
import { DaemonStopError } from './stop.errors'

describe('stop.errors', () => {
  describe('DaemonStopError', () => {
    const daemon = createTestDaemon({ pid: 4242 })

    it.each([
      [
        'a daemon of another user',
        DaemonStopProblem.Denied,
        'The daemon (pid 4242) belongs to another user, so "kannwas down" may not stop it.',
      ],
      [
        'a daemon that does not stop',
        DaemonStopProblem.Timeout,
        'The daemon (pid 4242) did not stop before its lock ran out. It may be stuck in a tick: stop process 4242 yourself.',
      ],
    ])('says what is wrong for %s', (_description, problem, expectedMessage) => {
      const error = new DaemonStopError({ daemon, problem })
      expect(error.message).toBe(expectedMessage)
    })

    it('hands back a value outside the known set unchanged', () => {
      const foreignInput = foreignValue as never

      const foreignResult = DaemonStopError.describe({ daemon, problem: foreignInput })

      expect(foreignResult).toBe(foreignInput)
    })

    it('is an AppError', () => {
      const error = new DaemonStopError({ daemon, problem: DaemonStopProblem.Denied })
      expect(error).toBeInstanceOf(AppError)
    })
  })
})
