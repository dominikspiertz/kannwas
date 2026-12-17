import { AppError } from '../../../shared/errors'
import type { RunStartFailure } from './run.types'
import { RunStartProblem } from './run.types'

export class RunStartError extends AppError {
  readonly runStartFailure: RunStartFailure

  static describe(runStartFailure: RunStartFailure) {
    switch (runStartFailure.problem) {
      case RunStartProblem.Interrupted:
        return `Run ${runStartFailure.runId} was interrupted before its agent finished: the agent hit its timeout, or the harness ended the turn on its own.`
      case RunStartProblem.LeaseLost:
        return `Run ${runStartFailure.runId} lost its lease while the agent worked, so the agent was stopped.`
      default:
        return runStartFailure satisfies never
    }
  }

  constructor(runStartFailure: RunStartFailure) {
    super('run-start', RunStartError.describe(runStartFailure))
    this.runStartFailure = runStartFailure
  }
}
