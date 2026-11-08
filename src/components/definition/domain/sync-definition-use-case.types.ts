import type { Definition } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import type { AdoptConfigResult } from './adopt-definition-use-case.types'
import type { ResolvedConfig } from './config-schema.types'

export interface SyncDefinitionInput {
  now: number
  projectDir: FilePath
}

/**
 * The definition the pipeline runs on after the sync, with its config parsed: the one just adopted
 * or confirmed, or the last good one when the files were refused.
 */
export interface LoadedDefinition {
  config: ResolvedConfig
  definition: Definition
}

export interface SyncedDefinition extends LoadedDefinition {
  adoption: AdoptConfigResult
}

/**
 * Nothing was ever adopted and the files were refused, so there is no definition to run on.
 */
export interface UnsyncedDefinition {
  adoption: AdoptConfigResult
  config?: undefined
  definition?: undefined
}

export type SyncDefinitionResult = SyncedDefinition | UnsyncedDefinition
