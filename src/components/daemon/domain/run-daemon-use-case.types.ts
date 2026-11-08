import type { Daemon } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import type { Notice } from './tick-notice-service.types'

export const RunDaemonState = {
  AlreadyRunning: 'already-running',
  Stopped: 'stopped',
} as const

export interface RunDaemonInput {
  /**
   * Called with everything a person running the daemon should read: that it is ready, a new
   * definition, a refusal (once), a started run, a run that ended or failed, a stall, a tick that
   * failed. The wording is made here; the caller only shows it.
   */
  onNotice: (notice: Notice) => void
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

export interface BootstrapDaemonInput extends Pick<RunDaemonInput, 'onNotice' | 'projectDir'> {
  pid: Daemon['pid']
  ttl: number
}
