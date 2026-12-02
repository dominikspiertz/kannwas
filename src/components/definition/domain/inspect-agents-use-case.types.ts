import type { ResolvedAgent } from './agent-schema.types'
import type { AgentFileProblem } from './resolve-agent-service.types'

export const AgentsState = {
  ConfigUnusable: 'config-unusable',
  Resolved: 'resolved',
  Unresolved: 'unresolved',
} as const

export type AgentsState = (typeof AgentsState)[keyof typeof AgentsState]

/**
 * The stages cannot be read, so it is not known which agents they name.
 */
export interface ConfigUnusableAgents {
  state: typeof AgentsState.ConfigUnusable
}

export interface ResolvedAgents {
  /**
   * The agents the stages name, each once, in the order of their files.
   */
  agents: ResolvedAgent[]
  state: typeof AgentsState.Resolved
}

export interface UnresolvedAgents {
  problems: AgentFileProblem[]
  state: typeof AgentsState.Unresolved
}

export type InspectAgentsResult = ConfigUnusableAgents | ResolvedAgents | UnresolvedAgents
