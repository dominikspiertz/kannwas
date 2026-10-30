import type { Daemon } from '../../../db'

export const AcquireDaemonLockState = {
  Acquired: 'acquired',
  Held: 'held',
} as const

export type AcquireDaemonLockState =
  (typeof AcquireDaemonLockState)[keyof typeof AcquireDaemonLockState]

export interface AcquireDaemonLockResult {
  daemon: Daemon
  state: AcquireDaemonLockState
}
