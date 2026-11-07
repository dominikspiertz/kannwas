import type { Definition } from '../../../db'
import type { LoadedAgentFile } from './agent.types'
import type { ResolvedConfig } from './config-schema.types'

export const StageAgentState = {
  AgentFileMissing: 'agent-file-missing',
  ConfigUnreadable: 'config-unreadable',
  Found: 'found',
  StageHasNoAgent: 'stage-has-no-agent',
  StageUnknown: 'stage-unknown',
} as const

export type StageAgentState = (typeof StageAgentState)[keyof typeof StageAgentState]

export type StageAgentDefinition = Pick<Definition, 'agentFiles' | 'configFile'>

export interface FoundStageAgent extends Pick<LoadedAgentFile, 'agent' | 'agentPrompt'> {
  config: ResolvedConfig
  /**
   * The framework rules the definition was adopted with. A definition from before they were part
   * of it has none.
   */
  systemPrompt?: string
  state: typeof StageAgentState.Found
}

export interface AgentFileMissingStageAgent {
  agentId: string
  state: typeof StageAgentState.AgentFileMissing
}

export interface ConfigUnreadableStageAgent {
  state: typeof StageAgentState.ConfigUnreadable
}

export interface StageHasNoAgentStageAgent {
  state: typeof StageAgentState.StageHasNoAgent
}

export interface StageUnknownStageAgent {
  state: typeof StageAgentState.StageUnknown
}

export type FindStageAgentResult =
  | FoundStageAgent
  | AgentFileMissingStageAgent
  | ConfigUnreadableStageAgent
  | StageHasNoAgentStageAgent
  | StageUnknownStageAgent

export type StageAgentFailure = Exclude<FindStageAgentResult, FoundStageAgent>
