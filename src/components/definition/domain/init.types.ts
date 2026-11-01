import type { locateStore } from '../../../db'
import type { AppErrorOptions } from '../../../shared/errors'
import type { ValidConfig } from './config.types'
import type {
  HalfInitializedProject,
  InspectProjectResult,
  UninitializedProject,
} from './inspect-project-use-case.types'

export const InitProblem = {
  Refused: 'refused',
  StoreFailed: 'store-failed',
} as const

export type InitProblem = (typeof InitProblem)[keyof typeof InitProblem]

export interface RefusedInit {
  inspectionResult: Exclude<
    InspectProjectResult,
    UninitializedProject | HalfInitializedProject | ValidConfig
  >
  problem: typeof InitProblem.Refused
}

export interface StoreFailedInit extends Pick<AppErrorOptions, 'cause'> {
  problem: typeof InitProblem.StoreFailed
  rollbackCause?: Error
  storeLocation: ReturnType<typeof locateStore>
}

export type InitErrorInput = RefusedInit | StoreFailedInit
