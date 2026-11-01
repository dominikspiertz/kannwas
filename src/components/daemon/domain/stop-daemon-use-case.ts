import type { Daemon, Store } from '../../../db'
import { closeStore } from '../../../db'
import { isProcessAlive, terminateProcess } from '../../../shared/utils'
import { inspectStore, StoreState } from '../../definition'
import { findDaemon, releaseDaemon } from '../data-access'
import { DaemonStopProblem } from './daemon.types'
import { openStore } from './open-store-use-case'
import { DaemonStopError } from './stop.errors'
import type { StopDaemonInput, StopDaemonResult } from './stop-daemon-use-case.types'
import { StopDaemonState } from './stop-daemon-use-case.types'

const msPollInterval = 250

const isHeldBy = (store: Store, { pid }: Daemon) =>
  findDaemon(store) !== undefined && isProcessAlive(pid)

const waitForDaemonToEnd = async (store: Store, daemon: Daemon) => {
  while (isHeldBy(store, daemon) && Date.now() < daemon.expiresAt) {
    await Bun.sleep(msPollInterval)
  }

  if (isHeldBy(store, daemon)) {
    throw new DaemonStopError({ daemon, problem: DaemonStopProblem.Timeout })
  }

  // A daemon that is killed hard cannot free its own lock.
  releaseDaemon(store, daemon.pid)
}

const endDaemon = async (store: Store): Promise<StopDaemonResult> => {
  const daemon = findDaemon(store)

  if (!daemon) {
    return { state: StopDaemonState.NotRunning }
  }

  if (daemon.expiresAt < Date.now() || !isProcessAlive(daemon.pid)) {
    releaseDaemon(store, daemon.pid)

    return { daemon, state: StopDaemonState.Removed }
  }

  if (!terminateProcess(daemon.pid)) {
    throw new DaemonStopError({ daemon, problem: DaemonStopProblem.Denied })
  }

  await waitForDaemonToEnd(store, daemon)

  return { daemon, state: StopDaemonState.Stopped }
}

/**
 * Stops the daemon of a project by signalling the process that holds the lock. The lock proves
 * the process is ours: a live daemon renews it every tick. A project without a store has no
 * daemon.
 */
export const stopDaemon = async ({ projectDir }: StopDaemonInput): Promise<StopDaemonResult> => {
  const inspectStoreResult = await inspectStore(projectDir)

  // Without a store no daemon can hold a lock, so there is nothing to stop and nothing to explain.
  if (inspectStoreResult.state === StoreState.Missing) {
    return { state: StopDaemonState.NotRunning }
  }

  const store = openStore(projectDir, inspectStoreResult)

  try {
    return await endDaemon(store)
  } finally {
    closeStore(store)
  }
}
