import type {
  NewSessionRequest,
  PromptResponse,
  SessionConfigOption,
  SessionId,
} from '@agentclientprotocol/sdk'
import type {
  AgentEvent,
  AgentSetup,
  ConfigOptionSetting,
  Harness,
  HarnessSetup,
} from './harness.types'

export interface RunAcpSessionInput extends Pick<HarnessSetup, 'drivenExecutablePath'> {
  agent: AgentSetup
  cwd: NewSessionRequest['cwd']
  onEvent: (event: AgentEvent) => void
  /**
   * Sent in order, each in the same session as the one before, so a later prompt is answered with
   * everything the agent did in context. A prompt is sent only when the turn before it ended on its
   * own. The message and the stop reason of the result are those of the last turn.
   */
  prompts: [string, ...string[]]
  harness: Harness
  signal: AbortSignal
}

export interface RunAcpSessionResult {
  /**
   * What the agent said, in the order it said it.
   */
  message: string
  sessionId: SessionId
  stopReason: PromptResponse['stopReason']
}

export interface SetConfigOptionsInput {
  offeredOptions: SessionConfigOption[]
  harnessId: Harness['id']
  sessionId: SessionId
  settings: ConfigOptionSetting[]
}

export interface TalkToHarnessInput extends Omit<RunAcpSessionInput, 'onEvent'> {
  /**
   * Called before each prompt, so the caller can start collecting what the agent says anew.
   */
  startTurn: () => void
}

export interface PromptSessionInput extends Pick<TalkToHarnessInput, 'startTurn'> {
  sessionId: SessionId
  text: string
}
