import type { Definition } from '../../../db'
import type { ReadableAgentFile } from './agent-file-client.types'
import type { UnusableConfig } from './config.types'
import type { ReadableConfigFile } from './config-file-client.types'
import type { ResolvedConfig } from './config-schema.types'
import type { AgentFileProblem } from './resolve-agent-service.types'

export const AdoptionState = {
  Adopted: 'adopted',
  AgentsRefused: 'agents-refused',
  ConfigRefused: 'config-refused',
  Unchanged: 'unchanged',
} as const

export type AdoptionState = (typeof AdoptionState)[keyof typeof AdoptionState]

export interface AdoptConfigInput {
  /**
   * The file the config text was read from. Absent for a text that was not read from a file.
   */
  configPath?: ReadableConfigFile['path']
  configText: ReadableConfigFile['text']
  now: number
  agentFiles: ReadableAgentFile[]
  /**
   * The prompt file of the project, empty when it has none.
   */
  projectPrompt: string
  /**
   * The prompt file the binary ships.
   */
  systemPrompt: string
}

export interface AdoptedDefinition {
  /**
   * The config of the definition, parsed from the text that was adopted.
   */
  config: ResolvedConfig
  definition: Definition
  state: typeof AdoptionState.Adopted
}

export interface UnchangedDefinition {
  /**
   * The config of the current definition, parsed from the text that was just read. It is the
   * config the stored text holds, because the hashes are equal.
   */
  config: ResolvedConfig
  definition: Definition
  state: typeof AdoptionState.Unchanged
}

export interface ConfigRefusedDefinition {
  /**
   * Why the config cannot be used: it is missing, ambiguous or unreadable, or it was read and does
   * not parse.
   */
  unusableConfig: UnusableConfig
  state: typeof AdoptionState.ConfigRefused
}

export interface AgentsRefusedDefinition {
  problems: AgentFileProblem[]
  state: typeof AdoptionState.AgentsRefused
}

export type RefusedAdoption = ConfigRefusedDefinition | AgentsRefusedDefinition

export type AdoptConfigResult =
  | AdoptedDefinition
  | UnchangedDefinition
  | ConfigRefusedDefinition
  | AgentsRefusedDefinition
