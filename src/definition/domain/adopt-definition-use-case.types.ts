import type { Definition } from '../../db/sqlite'
import type { ParseConfigResult, ValidConfig } from './config.types'
import type { HashDefinitionInput } from './hash-service.types'

export const AdoptionState = {
  Adopted: 'adopted',
  Refused: 'refused',
  Unchanged: 'unchanged',
} as const

export type AdoptionState = (typeof AdoptionState)[keyof typeof AdoptionState]

export interface AdoptConfigInput {
  agentFiles: HashDefinitionInput['agentFiles']
  configText: string
  now: number
}

export interface AdoptedDefinition {
  definition: Definition
  state: typeof AdoptionState.Adopted
}

export interface UnchangedDefinition {
  definition: Definition
  state: typeof AdoptionState.Unchanged
}

export interface RefusedDefinition {
  parseResult: Exclude<ParseConfigResult, ValidConfig>
  state: typeof AdoptionState.Refused
}

export type AdoptConfigResult = AdoptedDefinition | UnchangedDefinition | RefusedDefinition
