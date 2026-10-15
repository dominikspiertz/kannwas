import type { AdoptConfigResult } from './adopt-definition-use-case.types'
import type { InspectConfigResult, UninitializedConfig, ValidConfig } from './config.types'
import type { Config } from './config-schema.types'
import type {
  WriteInstanceFilesInput,
  WriteInstanceFilesResult,
} from './instance-file-client.types'
import type { StageStatus } from './stage-service.types'

export const InitState = {
  AlreadyInitialized: 'already-initialized',
  Initialized: 'initialized',
  Refused: 'refused',
} as const

export type InitState = (typeof InitState)[keyof typeof InitState]

export interface InitProjectInput extends Pick<WriteInstanceFilesInput, 'projectDir'> {
  board: Config['board']
  now: number
  statuses: StageStatus[]
}

export interface AdoptInNewStoreInput
  extends Pick<InitProjectInput, 'now' | 'projectDir'>,
    Pick<WriteInstanceFilesInput, 'configText'> {}

export interface InitializedProject extends Pick<WriteInstanceFilesResult, 'written'> {
  adoption: AdoptConfigResult
  state: typeof InitState.Initialized
}

export interface AlreadyInitializedProject {
  state: typeof InitState.AlreadyInitialized
}

export interface RefusedProject {
  inspectionResult: Exclude<InspectConfigResult, UninitializedConfig | ValidConfig>
  state: typeof InitState.Refused
}

export type InitProjectResult = InitializedProject | AlreadyInitializedProject | RefusedProject
