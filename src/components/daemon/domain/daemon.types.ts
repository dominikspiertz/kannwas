import type { Daemon, locateStore } from '../../../db'

export const DaemonProblem = {
  LockLost: 'lock-lost',
  NoDefinition: 'no-definition',
  StoreLocked: 'store-locked',
  StoreMissing: 'store-missing',
  StoreUnusable: 'store-unusable',
} as const

export type DaemonProblem = (typeof DaemonProblem)[keyof typeof DaemonProblem]

export interface LockLostDaemon {
  problem: typeof DaemonProblem.LockLost
}

export interface NoDefinitionDaemon {
  problem: typeof DaemonProblem.NoDefinition
}

export interface StoreLockedDaemon {
  problem: typeof DaemonProblem.StoreLocked
  storeLocation: ReturnType<typeof locateStore>
}

export interface StoreMissingDaemon {
  problem: typeof DaemonProblem.StoreMissing
  storeLocation: ReturnType<typeof locateStore>
}

export interface StoreUnusableDaemon {
  cause: Error
  problem: typeof DaemonProblem.StoreUnusable
  storeLocation: ReturnType<typeof locateStore>
}

export type UnavailableDaemon =
  | LockLostDaemon
  | NoDefinitionDaemon
  | StoreLockedDaemon
  | StoreMissingDaemon
  | StoreUnusableDaemon

export interface DaemonLockInput {
  now: number
  pid: Daemon['pid']
  ttl: number
}

export const DaemonStopProblem = {
  Denied: 'denied',
  Timeout: 'timeout',
} as const

export type DaemonStopProblem = (typeof DaemonStopProblem)[keyof typeof DaemonStopProblem]

export interface StoppedDaemonFailure {
  daemon: Daemon
  problem: DaemonStopProblem
}
