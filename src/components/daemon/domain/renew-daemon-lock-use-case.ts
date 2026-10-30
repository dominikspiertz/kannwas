import type { Store } from '../../../db'
import { renewDaemon } from '../data-access'
import { DaemonUnavailableError } from './daemon.errors'
import type { DaemonLockInput } from './daemon.types'
import { DaemonProblem } from './daemon.types'

/**
 * Pushes the deadline of the lock forward. Throws when this daemon no longer holds it, so a daemon
 * that was too slow stops instead of writing next to the one that took over.
 */
export const renewDaemonLock = (store: Store, { now, pid, ttl }: DaemonLockInput) => {
  const renewedDaemon = renewDaemon(store, pid, { expiresAt: now + ttl, lastHeartbeat: now })

  if (!renewedDaemon) {
    throw new DaemonUnavailableError({ problem: DaemonProblem.LockLost })
  }
}
