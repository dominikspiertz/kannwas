import type { PromptResponse, SessionConfigOption, SessionId } from '@agentclientprotocol/sdk'
import type { FindExecutablesInput } from './executable-client.types'
import type { AgentEvent, AgentSetup, ConfigOptionSetting, Harness } from './harness.types'

export interface RunAcpSessionInput extends Pick<FindExecutablesInput, 'options' | 'projectDir'> {
  agent: AgentSetup
  onEvent: (event: AgentEvent) => void
  /**
   * Sent in order, each in the same session as the one before, so a later prompt is answered with
   * everything the agent did in context. A prompt is sent only when the turn before it ended on its
   * own. The message and the stop reason of the result are those of the last turn.
   */
  prompts: [string, ...string[]]
  harness: Harness
  signal: AbortSignal
  /**
   * Appended to the harness's own system prompt where the harness supports one, else sent ahead
   * of the first prompt.
   */
  systemPrompt: string
}

export interface RunAcpSessionResult {
  /**
   * What the agent said, in the order it said it.
   */
  message: string
  sessionId: SessionId
  stopReason: PromptResponse['stopReason']
}

export interface StartHarnessInput
  extends Pick<RunAcpSessionInput, 'agent' | 'harness' | 'options' | 'projectDir'> {}

export interface SetConfigOptionsInput {
  offeredOptions: SessionConfigOption[]
  harnessId: Harness['id']
  sessionId: SessionId
  settings: ConfigOptionSetting[]
}

export interface TalkToHarnessInput extends Omit<RunAcpSessionInput, 'onEvent' | 'options'> {
  /**
   * Called before each prompt, so the caller can start collecting what the agent says anew.
   */
  startTurn: () => void
}

export interface CreateSessionInput
  extends Pick<
    TalkToHarnessInput,
    'agent' | 'harness' | 'projectDir' | 'prompts' | 'systemPrompt'
  > {}

export interface PromptSessionInput extends Pick<TalkToHarnessInput, 'startTurn'> {
  sessionId: SessionId
  text: string
}
