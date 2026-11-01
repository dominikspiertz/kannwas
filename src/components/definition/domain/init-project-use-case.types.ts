import type { Board } from '../../board'
import type { ReadableAgentFile } from './agent-file-client.types'
import type { ValidConfig } from './config.types'
import type {
  HalfInitializedProject,
  InspectProjectResult,
  UninitializedProject,
} from './inspect-project-use-case.types'
import type {
  WriteInstanceFilesInput,
  WriteInstanceFilesResult,
} from './instance-file-client.types'

export const InitState = {
  AlreadyInitialized: 'already-initialized',
  Initialized: 'initialized',
  Refused: 'refused',
} as const

export type InitState = (typeof InitState)[keyof typeof InitState]

export interface InitProjectInput extends Pick<WriteInstanceFilesInput, 'projectDir'> {
  board: Board
  now: number
}

export interface SetupStoreInput
  extends Pick<InitProjectInput, 'now' | 'projectDir'>,
    Pick<WriteInstanceFilesInput, 'configText'> {
  agentFiles: ReadableAgentFile[]
}

export interface RemoveInitLeftoversInput
  extends Pick<InitProjectInput, 'projectDir'>,
    Pick<WriteInstanceFilesResult, 'written'> {
  hasExistingStore: boolean
  isUninitialized: boolean
}

export interface InitializedProject extends Pick<WriteInstanceFilesResult, 'written'> {
  state: typeof InitState.Initialized
}

export interface AlreadyInitializedProject {
  state: typeof InitState.AlreadyInitialized
}

export interface RefusedProject {
  inspectionResult: Exclude<
    InspectProjectResult,
    UninitializedProject | HalfInitializedProject | ValidConfig
  >
  state: typeof InitState.Refused
}

export type InitProjectResult = InitializedProject | AlreadyInitializedProject | RefusedProject
