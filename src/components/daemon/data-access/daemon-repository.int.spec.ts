import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { advanceClock, freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { createTestDaemon } from './daemon.fixtures'
import {
  claimDaemon,
  findDaemon,
  findDaemonWithLock,
  releaseDaemon,
  renewDaemon,
} from './daemon-repository'

describe('daemon-repository', () => {
  const msLockTtl = 5000
  const msPastLock = msLockTtl + 1

  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']
  let now: number

  const createLiveDaemon = () =>
    createTestDaemon({ expiresAt: now + msLockTtl, lastHeartbeat: now, startedAt: now })

  beforeEach(() => {
    ;({ db, tempDir } = createDb())
    now = freezeClock()
  })

  afterEach(async () => {
    restoreClock()
    await destroyDb({ db, tempDir })
  })

  describe('claimDaemon', () => {
    it('takes the lock when no daemon holds it', () => {
      const payload = createLiveDaemon()

      const claimedDaemon = claimDaemon(db, payload)

      expect(claimedDaemon).toEqual(payload)
    })

    it('leaves the lock with a daemon that is alive', () => {
      const holder = createLiveDaemon()
      claimDaemon(db, holder)

      const claimedDaemon = claimDaemon(db, createLiveDaemon())

      expect(claimedDaemon).toBeUndefined()
    })

    it('keeps the live daemon in the lock when it refuses a second one', () => {
      const holder = createLiveDaemon()
      claimDaemon(db, holder)

      claimDaemon(db, createLiveDaemon())
      const daemon = findDaemon(db)

      expect(daemon).toEqual(holder)
    })

    it('takes the lock from a daemon whose lock expired', () => {
      claimDaemon(db, createLiveDaemon())
      const later = advanceClock(msPastLock)
      const newcomer = createTestDaemon({
        expiresAt: later + msLockTtl,
        lastHeartbeat: later,
        startedAt: later,
      })

      const claimedDaemon = claimDaemon(db, newcomer)

      expect(claimedDaemon).toEqual(newcomer)
    })
  })

  describe('findDaemon', () => {
    it('finds no daemon when none holds the lock', () => {
      const daemon = findDaemon(db)
      expect(daemon).toBeUndefined()
    })

    it('finds the daemon that holds the lock', () => {
      const payload = createLiveDaemon()
      claimDaemon(db, payload)

      const daemon = findDaemon(db)

      expect(daemon).toEqual(payload)
    })
  })

  describe('findDaemonWithLock', () => {
    it('finds the daemon whose lock expires at this very instant', () => {
      const holder = createTestDaemon({ expiresAt: now })
      claimDaemon(db, holder)

      const daemonWithLock = findDaemonWithLock(db, now)

      expect(daemonWithLock).toEqual(holder)
    })

    it('finds no daemon whose lock has expired', () => {
      claimDaemon(db, createTestDaemon({ expiresAt: now - 1 }))

      const daemonWithLock = findDaemonWithLock(db, now)

      expect(daemonWithLock).toBeUndefined()
    })
  })

  describe('renewDaemon', () => {
    it('moves the deadline of the daemon that holds the lock', () => {
      const holder = createLiveDaemon()
      claimDaemon(db, holder)
      const later = advanceClock(msLockTtl)
      const update = { expiresAt: later + msLockTtl, lastHeartbeat: later }

      const renewed = renewDaemon(db, holder.pid, update)

      expect(renewed).toEqual({ ...holder, ...update })
    })

    it('renews nothing for a daemon that does not hold the lock', () => {
      const holder = createLiveDaemon()
      claimDaemon(db, holder)

      const renewed = renewDaemon(db, holder.pid + 1, {
        expiresAt: now + msLockTtl,
        lastHeartbeat: now,
      })

      expect(renewed).toBeUndefined()
    })
  })

  describe('releaseDaemon', () => {
    it('frees the lock of the daemon that holds it', () => {
      const holder = createLiveDaemon()
      claimDaemon(db, holder)

      releaseDaemon(db, holder.pid)
      const daemon = findDaemon(db)

      expect(daemon).toBeUndefined()
    })

    it('leaves the lock with a daemon other than the one that releases', () => {
      const holder = createLiveDaemon()
      claimDaemon(db, holder)

      releaseDaemon(db, holder.pid + 1)
      const daemon = findDaemon(db)

      expect(daemon).toEqual(holder)
    })
  })
})
