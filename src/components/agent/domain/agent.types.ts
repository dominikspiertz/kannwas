import type {
  McpServerStdio,
  SessionConfigId,
  SessionConfigValueId,
  SessionUpdate,
  ToolCallId,
} from '@agentclientprotocol/sdk'

export const AgentProviderId = {
  ClaudeCode: 'claude-code',
  Opencode: 'opencode',
} as const

export type AgentProviderId = (typeof AgentProviderId)[keyof typeof AgentProviderId]

export const AgentRunProblem = {
  OptionUnavailable: 'option-unavailable',
  ProviderUnavailable: 'provider-unavailable',
  UnknownProvider: 'unknown-provider',
} as const

export type AgentRunProblem = (typeof AgentRunProblem)[keyof typeof AgentRunProblem]

/**
 * What a run asks of the agent file: the model it names and the tools it grants. This component
 * does not import the definition, which names its harnesses from here.
 */
export interface AgentSetup {
  model: string
  tools: string[]
}

/**
 * One option of an ACP session, such as the model or the permission mode, and the value to set.
 */
export interface ConfigOptionSetting {
  id: SessionConfigId
  value: SessionConfigValueId
}

/**
 * How one harness is started and what it needs on top of the model and the grants. The harness
 * speaks ACP on its standard input and output.
 */
export interface AgentProvider extends Pick<McpServerStdio, 'args' | 'command'> {
  /**
   * Session options to set before the prompt, in this order, such as the permission mode.
   */
  configOptions?: ConfigOptionSetting[]
  /**
   * The harness-specific part of the new session, where a harness takes the grants of an agent
   * file only in its own spelling.
   */
  createSessionMeta?: (setup: AgentSetup) => Record<string, unknown>
  /**
   * Environment variables for the executable, where a harness takes the grants of an agent file or
   * the location of another executable only from its environment.
   */
  createEnv?: (setup: AgentSetup) => Record<string, string>
  id: AgentProviderId
  /**
   * Executables besides the command that must be installed, such as the Claude CLI an adapter drives.
   */
  neededExecutables?: string[]
}

/**
 * A tool the agent asked for and the run refused, by the name the harness gave it, or by the title
 * of the call where the harness names no tool.
 */
export interface ToolDeniedEvent {
  sessionUpdate: 'tool_denied'
  tool: string
  toolCallId: ToolCallId
}

/**
 * One thing that happened while the agent worked: what it reported, as ACP names it
 * (agent_message_chunk, tool_call, tool_call_update, plan, usage_update), or a tool the run refused.
 */
export type AgentEvent = SessionUpdate | ToolDeniedEvent

export interface UnknownProviderFailure {
  known: string[]
  problem: typeof AgentRunProblem.UnknownProvider
  provider: string
}

export interface ProviderUnavailableFailure {
  command: AgentProvider['command']
  problem: typeof AgentRunProblem.ProviderUnavailable
  provider: AgentProviderId
}

export interface OptionUnavailableFailure {
  configId: SessionConfigId
  offered: SessionConfigValueId[]
  problem: typeof AgentRunProblem.OptionUnavailable
  provider: AgentProviderId
  value: SessionConfigValueId
}

export type AgentRunFailure =
  | UnknownProviderFailure
  | ProviderUnavailableFailure
  | OptionUnavailableFailure
