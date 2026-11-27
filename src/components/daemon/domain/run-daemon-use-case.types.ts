import type { Daemon } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import type { AdoptConfigResult } from '../../definition'
import type { DaemonLockInput } from './daemon.types'
import type { RunTickInput } from './run-tick-use-case.types'
import type { Notice } from './tick-notice-service.types'

export const RunDaemonState = {
  AlreadyRunning: 'already-running',
  Stopped: 'stopped',
} as const

export interface RunDaemonInput {
  /**
   * Called with everything a person running the daemon should read: that it is ready, a new
   * definition, a refusal (once), a started run, a run that ended or failed, a stall, a tick that
   * failed (once per problem). The wording is made here; the caller only shows it.
   */
  onNotice: (notice: Notice) => void
  projectDir: FilePath
  signal: AbortSignal
}

/**
 * What a tick leaves for the next one to compare itself with: the state of the adoption, which a
 * tick that failed carries over from the one before, and the message of the failure when the tick
 * failed.
 */
export interface TickOutcome {
  adoptionState: AdoptConfigResult['state']
  errorMessage?: string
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

export interface RunTickAndCaptureOutcomeInput extends RunTickInput, Pick<DaemonLockInput, 'ttl'> {}
