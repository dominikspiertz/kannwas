import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { createTestCommand } from './command.fixtures'
import { dequeueNextCommand, enqueueCommand, recordCommandError } from './command-repository'

describe('command-repository', () => {
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']

  beforeEach(() => {
    ;({ db, tempDir } = createDb())
  })

  afterEach(async () => {
    await destroyDb({ db, tempDir })
  })

  it('enqueues a command that is then dequeued', () => {
    const payload = createTestCommand()
    const now = 2000

    enqueueCommand(db, payload)
    const dequeued = dequeueNextCommand(db, now)

    expect(dequeued).toEqual({ ...payload, consumedAt: now })
  })

  it('dequeues the oldest unconsumed command first', () => {
    const older = createTestCommand({ createdAt: 1000 })
    const newer = createTestCommand({ createdAt: 2000 })
    const now = 3000

    enqueueCommand(db, newer)
    enqueueCommand(db, older)
    const dequeued = dequeueNextCommand(db, now)

    expect(dequeued).toEqual({ ...older, consumedAt: now })
  })

  it('never dequeues the same command twice', () => {
    const payload = createTestCommand()
    const firstClaim = 2000
    const secondClaim = 3000

    enqueueCommand(db, payload)
    dequeueNextCommand(db, firstClaim)
    const second = dequeueNextCommand(db, secondClaim)

    expect(second).toBeUndefined()
  })

  it('records an error on a command after it fails', () => {
    const payload = createTestCommand()
    const error = 'board adapter unreachable'
    const claimedAt = 2000

    enqueueCommand(db, payload)
    dequeueNextCommand(db, claimedAt)
    const recorded = recordCommandError(db, payload.id, error)

    expect(recorded).toEqual({ ...payload, consumedAt: claimedAt, error })
  })

  it('dequeues nothing when the queue is empty', () => {
    const now = 1000

    const dequeued = dequeueNextCommand(db, now)

    expect(dequeued).toBeUndefined()
  })
})
