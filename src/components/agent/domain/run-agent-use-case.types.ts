import type { RunAcpSessionInput } from './acp-client.types'
import type { AgentProviderId, AgentSetup } from './agent.types'

export interface RunAgentSetup extends AgentSetup {
  provider: AgentProviderId
  timeout?: string | undefined
}

export interface RunAgentInput extends Pick<RunAcpSessionInput, 'onEvent' | 'prompt'> {
  agent: RunAgentSetup
  projectDir: string
  /**
   * Stops the run from outside, such as a daemon that is told to stop. The timeout of the agent
   * file stops it too.
   */
  signal?: AbortSignal
}
