import type { Daemon } from '../../../db'
import type { FilePath } from '../../../shared/utils'

export const RunDaemonState = {
  AlreadyRunning: 'already-running',
  Stopped: 'stopped',
} as const

export interface RunDaemonInput {
  /**
   * Called once the project, the board and the store are checked, this daemon holds the lock and
   * the first tick is next.
   */
  onReady: () => void
  /**
   * Called with the error of a tick that failed. The daemon keeps running and ticks again.
   */
  onTickError: (error: Error) => void
  projectDir: FilePath
  signal: AbortSignal
}

export interface AlreadyRunningDaemon {
  daemon: Daemon
  state: typeof RunDaemonState.AlreadyRunning
}

export interface StoppedDaemon {
  state: typeof RunDaemonState.Stopped
}

export type RunDaemonResult = AlreadyRunningDaemon | StoppedDaemon
