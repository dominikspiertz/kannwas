import { AppError } from '../../../shared/errors'
import { appCommandName, appName, Separator } from '../../../shared/utils'
import { InvalidConfigError } from './config.errors'
import type { InitErrorInput, RefusedInit, StoreFailedInit } from './init.types'
import { InitProblem } from './init.types'
import { ProjectState } from './inspect-project-use-case.types'

export class InitError extends AppError {
  readonly inspectionResult?: RefusedInit['inspectionResult']
  readonly problem: InitProblem
  readonly rollbackCause?: Error

  static describeReason(reason: unknown) {
    return reason instanceof Error ? reason.message : `${reason}`
  }

  static describeRefusal({ inspectionResult }: RefusedInit) {
    switch (inspectionResult.state) {
      case ProjectState.AgentsBlocked:
        return `${inspectionResult.agentsDir} is a file, but the agents folder belongs there. Move the file aside and run "${appCommandName} init" again.`
      case ProjectState.Unadopted:
        return `This project is not initialized: config.yaml exists, but the store holds no adopted config. Move config.yaml aside and run "${appCommandName} init" again.`
      case ProjectState.Damaged:
        return `The store holds a config that was adopted before, but config.yaml is gone. Restore config.yaml from version control, or move .${appCommandName}/project.db aside to start over.`
      case ProjectState.StoreUnreadable:
        return `${appName} cannot read its existing store (${inspectionResult.storeLocation}). Move the file aside and run "${appCommandName} init" again.`
      default:
        return InvalidConfigError.describe(inspectionResult)
    }
  }

  static describeStoreFailure({
    cause,
    createdEntries,
    rollbackCause,
    storeLocation,
  }: StoreFailedInit) {
    const failure = `${appName} could not set up its store (${storeLocation}): ${InitError.describeReason(cause)}.`

    if (rollbackCause === undefined) {
      return `${failure} Nothing was changed. Fix the problem and run "${appCommandName} init" again.`
    }

    return `${failure} It could not undo its changes either: ${rollbackCause.message}. Remove these entries ${appName} created and run "${appCommandName} init" again: ${createdEntries.join(Separator.Comma)}.`
  }

  static describe(input: InitErrorInput) {
    switch (input.problem) {
      case InitProblem.Refused:
        return InitError.describeRefusal(input)
      case InitProblem.StoreFailed:
        return InitError.describeStoreFailure(input)
      default:
        return input satisfies never
    }
  }

  constructor(input: InitErrorInput) {
    super(`init-${input.problem}`, InitError.describe(input), {
      cause: input.problem === InitProblem.StoreFailed ? input.cause : undefined,
    })
    this.inspectionResult =
      input.problem === InitProblem.Refused ? input.inspectionResult : undefined
    this.problem = input.problem
    this.rollbackCause = input.problem === InitProblem.StoreFailed ? input.rollbackCause : undefined
  }
}
