import type { Definition, locateStore } from '../../../db'
import type { InspectConfigResult, MissingConfig } from './config.types'

export const ProjectState = {
  AgentsBlocked: 'agents-blocked',
  Damaged: 'damaged',
  HalfInitialized: 'half-initialized',
  StoreUnreadable: 'store-unreadable',
  Unadopted: 'unadopted',
  Uninitialized: 'uninitialized',
} as const

export type ProjectState = (typeof ProjectState)[keyof typeof ProjectState]

export interface UninitializedProject {
  state: typeof ProjectState.Uninitialized
}

export interface HalfInitializedProject {
  state: typeof ProjectState.HalfInitialized
}

export interface AgentsBlockedProject {
  agentsDir: string
  state: typeof ProjectState.AgentsBlocked
}

/**
 * A config that loads, with no definition in the store to show it was ever adopted.
 */
export interface UnadoptedProject {
  state: typeof ProjectState.Unadopted
}

export interface DamagedProject {
  existingDefinition: Definition
  state: typeof ProjectState.Damaged
}

export interface StoreUnreadableProject {
  cause: unknown
  state: typeof ProjectState.StoreUnreadable
  storeLocation: ReturnType<typeof locateStore>
}

export type InspectProjectResult =
  | UninitializedProject
  | HalfInitializedProject
  | AgentsBlockedProject
  | UnadoptedProject
  | DamagedProject
  | StoreUnreadableProject
  | Exclude<InspectConfigResult, MissingConfig>
