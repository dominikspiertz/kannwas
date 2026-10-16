import type { Definition, locateStore } from '../../../db'
import type { InspectConfigResult, MissingConfig } from './config.types'

export const ProjectState = {
  Damaged: 'damaged',
  HalfInitialized: 'half-initialized',
  StoreUnreadable: 'store-unreadable',
  Uninitialized: 'uninitialized',
} as const

export type ProjectState = (typeof ProjectState)[keyof typeof ProjectState]

export interface UninitializedProject {
  state: typeof ProjectState.Uninitialized
}

export interface HalfInitializedProject {
  state: typeof ProjectState.HalfInitialized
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
  | DamagedProject
  | StoreUnreadableProject
  | Exclude<InspectConfigResult, MissingConfig>
