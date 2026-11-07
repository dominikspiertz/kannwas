import type {
  NewSessionRequest,
  PromptResponse,
  SessionConfigOption,
  SessionId,
} from '@agentclientprotocol/sdk'
import type { AgentEvent, AgentProvider, AgentSetup, ConfigOptionSetting } from './agent.types'

export interface RunAcpSessionInput {
  agent: AgentSetup
  cwd: NewSessionRequest['cwd']
  onEvent: (event: AgentEvent) => void
  prompt: string
  provider: AgentProvider
  signal: AbortSignal
}

export interface RunAcpSessionResult {
  /**
   * The tools the agent asked for and the run refused.
   */
  deniedTools: string[]
  /**
   * What the agent said, in the order it said it.
   */
  message: string
  sessionId: SessionId
  stopReason: PromptResponse['stopReason']
}

export interface SetConfigOptionsInput {
  offeredOptions: SessionConfigOption[]
  provider: AgentProvider['id']
  sessionId: SessionId
  settings: ConfigOptionSetting[]
}
