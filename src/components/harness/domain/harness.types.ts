import type {
  McpServerStdio,
  SessionConfigId,
  SessionConfigValueId,
  SessionUpdate,
  ToolCallId,
} from '@agentclientprotocol/sdk/unstable'

export const HarnessId = {
  ClaudeCode: 'claude-code',
  Opencode: 'opencode',
} as const

export type HarnessId = (typeof HarnessId)[keyof typeof HarnessId]

export const HarnessProblem = {
  ExecutableMissing: 'executable-missing',
  OptionUnavailable: 'option-unavailable',
  Unknown: 'unknown',
  Unlisted: 'unlisted',
} as const

export type HarnessProblem = (typeof HarnessProblem)[keyof typeof HarnessProblem]

/**
 * What a run asks of the agent file: the model it names and the tools it grants. This component
 * does not import the definition, which names its harnesses from here.
 */
export interface AgentSetup {
  model: string
  tools: string[]
}

/**
 * What a harness is started with: the setup of the agent file, and the path of the executable the
 * harness drives. The path is absent for a harness that drives no executable.
 */
export interface HarnessSetup extends AgentSetup {
  drivenExecutablePath?: string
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
export interface Harness extends Pick<McpServerStdio, 'args' | 'command'> {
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
   * the path of another executable only from its environment.
   */
  createEnv?: (setup: HarnessSetup) => Record<string, string>
  id: HarnessId
  /**
   * The executable the command drives, such as the claude executable that claude-agent-acp drives. It
   * is found on the PATH, or where options.binary of the harness points.
   */
  drivenExecutable?: string
}

/**
 * A tool the agent asked for and the run refused, by the name the harness gave it, or by the title
 * of the call where the harness names no tool.
 */
export interface ToolDeniedEvent {
  sessionUpdate: 'tool_denied'
  /**
   * The title the harness gave the refused call, such as the command line of Bash.
   */
  title?: string
  tool: string
  toolCallId: ToolCallId
}

/**
 * One thing that happened while the agent worked: what it reported, as ACP names it
 * (agent_message_chunk, tool_call, tool_call_update, plan, usage_update), or a tool the run refused.
 */
export type AgentEvent = SessionUpdate | ToolDeniedEvent

export interface UnknownHarness {
  known: string[]
  problem: typeof HarnessProblem.Unknown
  harnessId: string
}

export interface ExecutableMissingHarness {
  /**
   * The options.binary of the harness: a path with a slash, or a name looked up on the PATH. Absent
   * for a harness with no binary, whose executable is looked up on the PATH by its own name.
   */
  binary?: string
  executable: string
  problem: typeof HarnessProblem.ExecutableMissing
  harnessId: HarnessId
}

export interface OptionUnavailableHarness {
  configId: SessionConfigId
  offered: SessionConfigValueId[]
  problem: typeof HarnessProblem.OptionUnavailable
  harnessId: HarnessId
  value: SessionConfigValueId
}

export interface UnlistedHarness {
  problem: typeof HarnessProblem.Unlisted
  harnessId: HarnessId
}

export type UnavailableHarness =
  | UnknownHarness
  | UnlistedHarness
  | ExecutableMissingHarness
  | OptionUnavailableHarness
