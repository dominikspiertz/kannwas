import type { Run } from '../../../db'
import type { RunAgentInput } from '../../agent'
import type { Agent } from '../../definition'

export interface StartRunInput extends Pick<Run, 'ticketId'> {
  pid: number
  projectDir: RunAgentInput['projectDir']
  signal: RunAgentInput['signal']
  /**
   * What the agent is asked to do, after the instructions of its agent file.
   */
  task: string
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

export interface ExecuteRunInput extends Pick<RunAgentInput, 'agent' | 'projectDir' | 'prompt'> {
  run: Run
  signal: AbortSignal
  ttl: number
}

export interface SettleRunInput extends Pick<Run, 'outcome' | 'stopReason'> {
  error?: Run['error']
}
