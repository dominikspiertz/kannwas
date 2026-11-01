import type { Store } from '../../../db'
import { isProcessAlive } from '../../../shared/utils'
import { claimDaemon, findDaemon, releaseDaemon } from '../data-access'
import type { AcquireDaemonLockResult } from './acquire-daemon-lock-use-case.types'
import { AcquireDaemonLockState } from './acquire-daemon-lock-use-case.types'
import type { DaemonLockInput } from './daemon.types'

/**
 * Takes the lock of the project for this daemon. The lock of a daemon whose process is gone is
 * taken at once, without waiting for it to run out. The result is the daemon that holds the lock,
 * which is another one when a live daemon got there first.
 */
export const acquireDaemonLock = (
  store: Store,
  input: DaemonLockInput
): AcquireDaemonLockResult => {
  const { now, pid, ttl } = input
  const previousDaemon = findDaemon(store)

  if (previousDaemon && !isProcessAlive(previousDaemon.pid)) {
    releaseDaemon(store, previousDaemon.pid)
  }

  const claimedDaemon = claimDaemon(store, {
    expiresAt: now + ttl,
    lastHeartbeat: now,
    pid,
    startedAt: now,
  })

  if (claimedDaemon) {
    return { daemon: claimedDaemon, state: AcquireDaemonLockState.Acquired }
  }

  const heldDaemon = findDaemon(store)

  return heldDaemon
    ? { daemon: heldDaemon, state: AcquireDaemonLockState.Held }
    : acquireDaemonLock(store, input)
}
