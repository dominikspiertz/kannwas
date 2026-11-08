import type { Definition, Run, Ticket } from '../../../db'
import type { RunAgentInput } from '../../agent'
import type { Agent, ResolvedConfig } from '../../definition'

export interface StartRunInput {
  /**
   * The parsed config of the definition.
   */
  config: ResolvedConfig
  definition: Definition
  pid: number
  projectDir: RunAgentInput['projectDir']
  signal: RunAgentInput['signal']
  /**
   * What the agent is asked to do, after the instructions of its agent file.
   */
  prompt: string
  ticket: Ticket
}

export interface StartRunResult {
  message: string
  run: Run
}

export interface OpenRunInput extends Pick<Run, 'definitionHash' | 'stageId' | 'ticketId'> {
  agent: Pick<Agent, 'id' | 'model' | 'provider'>
  pid: number
  ttl: number
}

export interface ExecuteRunInput extends Pick<RunAgentInput, 'agent' | 'projectDir'> {
  run: Run
  /**
   * The system prompt, the agent prompt and the prompt of the run, joined.
   */
  sessionPrompt: string
  signal: AbortSignal
  ttl: number
}
