import type { ReadableAgentFile } from './agent-file-client.types'
import type { ResolvedAgent } from './agent-schema.types'
import type { ConfigIssue } from './config.types'

export const AgentProblem = {
  Duplicate: 'duplicate',
  Invalid: 'invalid',
  Missing: 'missing',
  UnlistedHarness: 'unlisted-harness',
} as const

export type AgentProblem = (typeof AgentProblem)[keyof typeof AgentProblem]

export const ResolveAgentFilesState = {
  Resolved: 'resolved',
  Unresolved: 'unresolved',
} as const

export type ResolveAgentFilesState =
  (typeof ResolveAgentFilesState)[keyof typeof ResolveAgentFilesState]

export interface MissingAgent {
  agent: string
  problem: typeof AgentProblem.Missing
}

export interface DuplicateAgent {
  agent: string
  fileNames: string[]
  problem: typeof AgentProblem.Duplicate
}

export interface InvalidAgent {
  /**
   * The agent the file names, when its frontmatter can be read that far.
   */
  agent?: string
  fileName: string
  issues: ConfigIssue[]
  problem: typeof AgentProblem.Invalid
}

/**
 * An agent that runs on a harness the config does not list under harnesses.
 */
export interface UnlistedHarnessAgent {
  agent: string
  harness: ResolvedAgent['harness']
  problem: typeof AgentProblem.UnlistedHarness
}

export type AgentFileProblem = MissingAgent | DuplicateAgent | InvalidAgent | UnlistedHarnessAgent

/**
 * A valid agent file with the agent read from it.
 */
export interface ParsedAgentFile extends ReadableAgentFile {
  agent: ResolvedAgent
}

export type FindAgentProblemResult = AgentFileProblem | undefined

export interface ResolvedAgentFiles {
  agentFiles: Record<string, string>
  state: typeof ResolveAgentFilesState.Resolved
}

export interface UnresolvedAgentFiles {
  problems: AgentFileProblem[]
  state: typeof ResolveAgentFilesState.Unresolved
}

export type ResolveAgentFilesResult = ResolvedAgentFiles | UnresolvedAgentFiles
