import type { Definition } from '../../../db'
import type { ReadableAgentFile } from './agent-file-client.types'
import type { ParseConfigResult, ValidConfig } from './config.types'
import type { ReadableConfigFile } from './config-file-client.types'
import type { AgentFileProblem } from './resolve-agent-service.types'

export const AdoptionState = {
  Adopted: 'adopted',
  AgentsRefused: 'agents-refused',
  ConfigRefused: 'config-refused',
  Unchanged: 'unchanged',
} as const

export type AdoptionState = (typeof AdoptionState)[keyof typeof AdoptionState]

export interface AdoptConfigInput {
  configText: ReadableConfigFile['text']
  now: number
  agentFiles: ReadableAgentFile[]
  /**
   * The system prompt, as it resolves for the project: its own system prompt file, or the shipped one.
   */
  systemPrompt: string
}

export interface AdoptedDefinition {
  definition: Definition
  state: typeof AdoptionState.Adopted
}

export interface UnchangedDefinition {
  definition: Definition
  state: typeof AdoptionState.Unchanged
}

export interface ConfigRefusedDefinition {
  parseResult: Exclude<ParseConfigResult, ValidConfig>
  state: typeof AdoptionState.ConfigRefused
}

export interface AgentsRefusedDefinition {
  problems: AgentFileProblem[]
  state: typeof AdoptionState.AgentsRefused
}

export type AdoptConfigResult =
  | AdoptedDefinition
  | UnchangedDefinition
  | ConfigRefusedDefinition
  | AgentsRefusedDefinition
