import type { Definition, locateStore } from '../../../db'

export const StoreState = {
  Locked: 'locked',
  Missing: 'missing',
  Ready: 'ready',
  Unreadable: 'unreadable',
} as const

export type StoreState = (typeof StoreState)[keyof typeof StoreState]

export interface ReadyStore {
  /**
   * The newest definition the store holds, or nothing when none was adopted yet.
   */
  currentDefinition: Definition | undefined
  state: typeof StoreState.Ready
}

export interface MissingStore {
  state: typeof StoreState.Missing
  storeLocation: ReturnType<typeof locateStore>
}

export interface LockedStore {
  cause: Error
  state: typeof StoreState.Locked
  storeLocation: ReturnType<typeof locateStore>
}

export interface UnreadableStore {
  cause: Error
  state: typeof StoreState.Unreadable
  storeLocation: ReturnType<typeof locateStore>
}

export type InspectStoreResult = ReadyStore | MissingStore | LockedStore | UnreadableStore
