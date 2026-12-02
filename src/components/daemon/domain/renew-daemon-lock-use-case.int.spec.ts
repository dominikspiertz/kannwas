import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { advanceClock, freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { findDaemon } from '../data-access'
import { acquireDaemonLock } from './acquire-daemon-lock-use-case'
import { DaemonProblem } from './daemon.types'
import { renewDaemonLock } from './renew-daemon-lock-use-case'

describe('renew-daemon-lock-use-case', () => {
  const msLockTtl = 5000
  const msPastLock = msLockTtl + 1
  const firstPid = 1000
  const secondPid = 2000

  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']
  let now: number

  beforeEach(() => {
    ;({ db, tempDir } = createDb())
    now = freezeClock()
    acquireDaemonLock(db, { now, pid: firstPid, ttl: msLockTtl })
  })

  afterEach(async () => {
    restoreClock()
    await destroyDb({ db, tempDir })
  })

  describe('renewDaemonLock', () => {
    it('pushes the deadline of the daemon that holds the lock', () => {
      const later = advanceClock(msLockTtl)

      renewDaemonLock(db, { now: later, pid: firstPid, ttl: msLockTtl })
      const daemon = findDaemon(db)

      expect(daemon).toMatchObject({ expiresAt: later + msLockTtl, lastHeartbeat: later })
    })

    it('throws when another daemon took the lock over', () => {
      acquireDaemonLock(db, { now: advanceClock(msPastLock), pid: secondPid, ttl: msLockTtl })

      const renewLock = () => renewDaemonLock(db, { now, pid: firstPid, ttl: msLockTtl })

      expect(renewLock).toThrow(
        expect.objectContaining({ unavailableDaemon: { problem: DaemonProblem.LockLost } })
      )
    })
  })
})
