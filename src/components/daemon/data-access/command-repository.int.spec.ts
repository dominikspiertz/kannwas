import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { advanceClock, freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { createTestCommand } from './command.fixtures'
import { createCommand, dequeueNextCommand, recordCommandError } from './command-repository'

describe('command-repository', () => {
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']
  let now: number

  const msBetweenCommands = 1000

  beforeEach(() => {
    ;({ db, tempDir } = createDb())
    now = freezeClock()
  })

  afterEach(async () => {
    restoreClock()
    await destroyDb({ db, tempDir })
  })

  describe('createCommand', () => {
    it('creates a command that is then dequeued', () => {
      const payload = createTestCommand()

      createCommand(db, payload)
      const dequeued = dequeueNextCommand(db, now)

      expect(dequeued).toEqual({ ...payload, consumedAt: now })
    })
  })

  describe('dequeueNextCommand', () => {
    it('dequeues the oldest unconsumed command first', () => {
      const older = createTestCommand({ createdAt: now - 2 * msBetweenCommands })
      const newer = createTestCommand({ createdAt: now - msBetweenCommands })

      createCommand(db, newer)
      createCommand(db, older)
      const dequeued = dequeueNextCommand(db, now)

      expect(dequeued).toEqual({ ...older, consumedAt: now })
    })

    it('never dequeues the same command twice', () => {
      const payload = createTestCommand()
      const firstClaim = now
      const secondClaim = advanceClock(msBetweenCommands)

      createCommand(db, payload)
      dequeueNextCommand(db, firstClaim)
      const secondDequeuedCommand = dequeueNextCommand(db, secondClaim)

      expect(secondDequeuedCommand).toBeUndefined()
    })

    it('dequeues nothing when the queue is empty', () => {
      const dequeued = dequeueNextCommand(db, now)
      expect(dequeued).toBeUndefined()
    })
  })

  describe('recordCommandError', () => {
    it('records an error on a command after it fails', () => {
      const payload = createTestCommand()
      const error = 'board adapter unreachable'

      createCommand(db, payload)
      dequeueNextCommand(db, now)
      const recorded = recordCommandError(db, payload.id, error)

      expect(recorded).toEqual({ ...payload, consumedAt: now, error })
    })
  })
})
