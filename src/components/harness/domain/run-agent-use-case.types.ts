import type { RunAcpSessionInput } from './acp-client.types'
import type { AgentSetup, HarnessId } from './harness.types'

export interface RunAgentSetup extends AgentSetup {
  harness: HarnessId
  timeout?: string
}

export interface RunAgentInput extends Pick<RunAcpSessionInput, 'onEvent' | 'prompts'> {
  agent: RunAgentSetup
  projectDir: string
  /**
   * Stops the run from outside, such as a daemon that is told to stop. The timeout of the agent
   * file stops it too.
   */
  signal: AbortSignal
}
