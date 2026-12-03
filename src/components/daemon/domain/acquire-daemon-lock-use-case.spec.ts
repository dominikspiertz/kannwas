import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import * as DataAccess from '../data-access'
import { acquireDaemonLock } from './acquire-daemon-lock-use-case'
import { AcquireDaemonLockState } from './acquire-daemon-lock-use-case.types'

describe('acquire-daemon-lock-use-case', () => {
  const msLockTtl = 5000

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
    describe('a claim lost to a daemon that released the lock before it was read', () => {
      let claimDaemonSpy: ReturnType<typeof spyOn<typeof DataAccess, 'claimDaemon'>>
      let acquireDaemonLockResult: ReturnType<typeof acquireDaemonLock>

      beforeEach(() => {
        // the drizzle type of a returning upsert leaves out the row a lost claim does not return
        claimDaemonSpy = spyOn(DataAccess, 'claimDaemon').mockReturnValueOnce(undefined as never)

        acquireDaemonLockResult = acquireDaemonLock(db, { now, pid: process.pid, ttl: msLockTtl })
      })

      it('claims a second time', () => {
        expect(claimDaemonSpy).toHaveBeenNthCalledWith(2, db, {
          expiresAt: now + msLockTtl,
          lastHeartbeat: now,
          pid: process.pid,
          startedAt: now,
        })
      })

      it('acquires the lock with the second claim', () => {
        expect(acquireDaemonLockResult).toMatchObject({
          daemon: { pid: process.pid },
          state: AcquireDaemonLockState.Acquired,
        })
      })
    })
  })
})
