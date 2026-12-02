import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { advanceClock, freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { findDaemon } from '../data-access'
import { acquireDaemonLock } from './acquire-daemon-lock-use-case'
import { AcquireDaemonLockState } from './acquire-daemon-lock-use-case.types'

describe('acquire-daemon-lock-use-case', () => {
  const msLockTtl = 5000
  const msPastLock = msLockTtl + 1
  const firstPid = process.pid
  const secondPid = process.ppid

  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']
  let now: number

  beforeEach(() => {
    ;({ db, tempDir } = createDb())
    now = freezeClock()
  })

  afterEach(async () => {
    restoreClock()
    await destroyDb({ db, tempDir })
  })

  describe('acquireDaemonLock', () => {
    it('acquires the lock of a project nobody runs', () => {
      const acquireDaemonLockResult = acquireDaemonLock(db, { now, pid: firstPid, ttl: msLockTtl })

      expect(acquireDaemonLockResult).toEqual({
        daemon: {
          expiresAt: now + msLockTtl,
          id: 1,
          lastHeartbeat: now,
          pid: firstPid,
          startedAt: now,
        },
        state: AcquireDaemonLockState.Acquired,
      })
    })

    it('answers with the daemon that holds the lock', () => {
      acquireDaemonLock(db, { now, pid: firstPid, ttl: msLockTtl })

      const acquireDaemonLockResult = acquireDaemonLock(db, {
        now: advanceClock(1),
        pid: secondPid,
        ttl: msLockTtl,
      })

      expect(acquireDaemonLockResult).toMatchObject({
        daemon: { pid: firstPid },
        state: AcquireDaemonLockState.Held,
      })
    })

    it('leaves the lock with the daemon that holds it', () => {
      acquireDaemonLock(db, { now, pid: firstPid, ttl: msLockTtl })

      acquireDaemonLock(db, { now: advanceClock(1), pid: secondPid, ttl: msLockTtl })
      const daemon = findDaemon(db)

      expect(daemon).toMatchObject({ pid: firstPid })
    })

    it('takes the lock at once from a daemon whose process is gone', async () => {
      const child = Bun.spawn(['true'])
      await child.exited
      acquireDaemonLock(db, { now, pid: child.pid, ttl: msLockTtl })

      const acquireDaemonLockResult = acquireDaemonLock(db, {
        now: advanceClock(1),
        pid: secondPid,
        ttl: msLockTtl,
      })

      expect(acquireDaemonLockResult).toMatchObject({
        daemon: { pid: secondPid },
        state: AcquireDaemonLockState.Acquired,
      })
    })

    it('takes the lock over from a daemon that stopped renewing it', () => {
      acquireDaemonLock(db, { now, pid: firstPid, ttl: msLockTtl })

      const acquireDaemonLockResult = acquireDaemonLock(db, {
        now: advanceClock(msPastLock),
        pid: secondPid,
        ttl: msLockTtl,
      })

      expect(acquireDaemonLockResult).toMatchObject({
        daemon: { pid: secondPid },
        state: AcquireDaemonLockState.Acquired,
      })
    })
  })
})
