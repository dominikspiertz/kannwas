import type { Run } from '../../../db'
import { AppError } from '../../../shared/errors'
import type { StageAgentFailure } from '../../definition'
import { StageAgentState } from '../../definition'
import type { RunStartFailure } from './run.types'
import { RunStartProblem } from './run.types'

export class RunStartError extends AppError {
  readonly runStartFailure: RunStartFailure

  static describeStageAgent(stageAgent: StageAgentFailure, stageId: Run['stageId']) {
    switch (stageAgent.state) {
      case StageAgentState.AgentFileMissing:
        return `The definition holds no readable agent file for "${stageAgent.agentId}". Run kannwas init again, or restore the file.`
      case StageAgentState.ConfigUnreadable:
        return 'The config of the current definition cannot be read.'
      case StageAgentState.StageHasNoAgent:
        return `Stage "${stageId}" has no agent, so nothing runs there.`
      case StageAgentState.StageUnknown:
        return `The current definition has no stage "${stageId}".`
      default:
        return stageAgent satisfies never
    }
  }

  static describe(runStartFailure: RunStartFailure) {
    switch (runStartFailure.problem) {
      case RunStartProblem.ConfigUnreadable:
        return 'The config of the current definition cannot be read.'
      case RunStartProblem.LeaseLost:
        return `Run ${runStartFailure.runId} lost its lease while the agent worked, so the agent was stopped.`
      case RunStartProblem.NoDefinition:
        return 'No definition was adopted yet. Run kannwas init.'
      case RunStartProblem.StageAgentUnavailable:
        return RunStartError.describeStageAgent(runStartFailure.stageAgent, runStartFailure.stageId)
      case RunStartProblem.TicketUnknown:
        return `There is no ticket ${runStartFailure.ticketId}.`
      default:
        return runStartFailure satisfies never
    }
  }

  constructor(runStartFailure: RunStartFailure) {
    super('run-start', RunStartError.describe(runStartFailure))
    this.runStartFailure = runStartFailure
  }
}
