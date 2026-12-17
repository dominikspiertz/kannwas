import type { Board } from '../../board'
import type { AdoptConfigInput } from './adopt-definition-use-case.types'
import type { StoreFailedInit } from './init.types'
import type {
  FindCreatedInstanceEntriesInput,
  WriteInstanceFilesInput,
  WriteInstanceFilesResult,
} from './instance-file-client.types'

export const InitState = {
  AlreadyInitialized: 'already-initialized',
  Cancelled: 'cancelled',
  Initialized: 'initialized',
} as const

export type InitState = (typeof InitState)[keyof typeof InitState]

export interface InitProjectInput extends Pick<WriteInstanceFilesInput, 'projectDir'> {
  /**
   * Asks the person which board to use and whether to go on. Nothing: they chose not to.
   */
  chooseBoard: () => Promise<Board | undefined>
  now: number
}

export interface SetupStoreInput
  extends Pick<InitProjectInput, 'now' | 'projectDir'>,
    Pick<WriteInstanceFilesInput, 'configText'>,
    Pick<AdoptConfigInput, 'agentFiles' | 'projectPrompt' | 'systemPrompt'> {}

export interface AbortInitInput
  extends FindCreatedInstanceEntriesInput,
    Pick<StoreFailedInit, 'cause'> {}

export interface WriteInitFilesInput
  extends WriteInstanceFilesInput,
    Pick<FindCreatedInstanceEntriesInput, 'instanceEntries'> {}

export interface InitializedProject extends Pick<WriteInstanceFilesResult, 'written'> {
  state: typeof InitState.Initialized
}

export interface AlreadyInitializedProject {
  state: typeof InitState.AlreadyInitialized
}

export interface CancelledProject {
  state: typeof InitState.Cancelled
}

export type InitProjectResult = InitializedProject | AlreadyInitializedProject | CancelledProject
