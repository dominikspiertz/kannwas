import type { Store } from '../../../db'
import { claimDaemon, findDaemon } from '../data-access'
import type { AcquireDaemonLockResult } from './acquire-daemon-lock-use-case.types'
import { AcquireDaemonLockState } from './acquire-daemon-lock-use-case.types'
import type { DaemonLockInput } from './daemon.types'

/**
 * Takes the lock of the project for this daemon. The result is the daemon that holds it, which is
 * another one when a live daemon got there first.
 */
export const acquireDaemonLock = (
  store: Store,
  input: DaemonLockInput
): AcquireDaemonLockResult => {
  const { now, pid, ttl } = input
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
