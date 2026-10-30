import type { Daemon } from '../../../db'
import type { FilePath } from '../../../shared/utils'

export const StopDaemonState = {
  NotRunning: 'not-running',
  Removed: 'removed',
  Stopped: 'stopped',
} as const

export interface StopDaemonInput {
  projectDir: FilePath
}

export interface NotRunningStop {
  state: typeof StopDaemonState.NotRunning
}

/**
 * Removed: the lock was stale (expired, or its process gone) and is deleted. Stopped: the daemon
 * ended on request.
 */
export interface EndedStop {
  daemon: Daemon
  state: typeof StopDaemonState.Removed | typeof StopDaemonState.Stopped
}

export type StopDaemonResult = EndedStop | NotRunningStop
