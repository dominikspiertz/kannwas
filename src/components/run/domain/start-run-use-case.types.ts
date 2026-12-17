import type { Definition, Run, RunStopReason, Ticket } from '../../../db'
import type { Agent, FoundStageAgent, ResolvedConfig } from '../../definition'
import type { RunAgentInput } from '../../harness'
import type { ClassifyRunStopReasonInput } from './run-service.types'
import type { VerdictJudgment } from './verdict.types'

/**
 * A run the daemon judged: what it made of the end of the run, before the run is closed.
 */
export interface JudgedRun {
  /**
   * The display name of the agent that ran, which the board shows as the author of the report.
   */
  agentName: Agent['name']
  judgment: VerdictJudgment
  run: Run
  ticket: Ticket
}

export interface StartRunInput {
  /**
   * The parsed config of the definition.
   */
  config: ResolvedConfig
  definition: Definition
  /**
   * Called with the judged run for a turn that ended on its own, after it is recorded and before the
   * run is closed. It writes the judgment where it is needed, such as the board. It answers whether
   * the ticket was routed to the stage of the judgment: when it was not, the ticket stays in its stage
   * and waits for a person. A throw closes the run as failed and leaves the ticket where it was.
   */
  onJudgment: (judgedRun: JudgedRun) => Promise<boolean>
  pid: number
  projectDir: RunAgentInput['projectDir']
  signal: RunAgentInput['signal']
  /**
   * What the agent is asked to do, after the instructions of its agent file.
   */
  prompt: string
  stageAgent: FoundStageAgent
  ticket: Ticket
}

export interface ExecuteRunResult {
  message: string
  run: Run
}

export interface StartRunResult {
  /**
   * Settles when the agent is done and the run is closed. It rejects when the run closed as failed.
   */
  execution: Promise<ExecuteRunResult>
}

export interface OpenRunInput extends Pick<Run, 'definitionHash' | 'stageId' | 'ticketId'> {
  agent: Pick<Agent, 'id' | 'model' | 'harness'>
  pid: number
  ttl: number
}

export interface ExecuteRunInput
  extends Pick<RunAgentInput, 'projectDir'>,
    Pick<StartRunInput, 'config' | 'onJudgment' | 'ticket'>,
    Pick<JudgedRun, 'agentName'>,
    Pick<RunAgentInput, 'prompts' | 'systemPrompt'> {
  /**
   * What the harness runs, and the timeout of its agent file: the run falls back to the config's.
   */
  agent: RunAgentInput['agent'] & Pick<Agent, 'timeout'>
  run: Run
  signal: AbortSignal
  ttl: number
}

export interface JudgeTurnInput extends Pick<ExecuteRunInput, 'config' | 'run' | 'ticket'> {
  /**
   * What the agent answered when it was asked for its verdict.
   */
  message: string
}

export interface ConcludeTurnInput
  extends JudgeTurnInput,
    Pick<ExecuteRunInput, 'agentName' | 'onJudgment'> {
  stopReason: RunStopReason
}

export interface RequireStopReasonInput extends Omit<ClassifyRunStopReasonInput, 'wasToolDenied'> {
  runId: Run['id']
}
