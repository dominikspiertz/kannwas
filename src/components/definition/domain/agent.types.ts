import type { ResolvedAgent } from './agent-schema.types'
import type { ConfigIssue } from './config.types'

export const AgentWorkspace = {
  Repo: 'repo',
  Worktree: 'worktree',
} as const

export type AgentWorkspace = (typeof AgentWorkspace)[keyof typeof AgentWorkspace]

export const AgentFileState = {
  Invalid: 'invalid',
  Loaded: 'loaded',
} as const

export type AgentFileState = (typeof AgentFileState)[keyof typeof AgentFileState]

export interface LoadedAgentFile {
  state: typeof AgentFileState.Loaded
  agent: ResolvedAgent
  agentPrompt: string
}

export interface InvalidAgentFile {
  state: typeof AgentFileState.Invalid
  /**
   * The id the frontmatter gives, when it can be read even though the file is not valid.
   */
  id?: ResolvedAgent['id']
  issues: ConfigIssue[]
}

export type ParseAgentFileResult = LoadedAgentFile | InvalidAgentFile
