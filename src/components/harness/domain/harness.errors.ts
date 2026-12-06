import type { AppErrorOptions } from '../../../shared/errors'
import { AppError } from '../../../shared/errors'
import { Separator } from '../../../shared/utils'
import type { AgentRunFailure } from './harness.types'
import { AgentRunProblem } from './harness.types'

export class AgentRunError extends AppError {
  readonly agentRunFailure: AgentRunFailure

  static describe(agentRunFailure: AgentRunFailure) {
    switch (agentRunFailure.problem) {
      case AgentRunProblem.UnknownHarness:
        return `No harness is called "${agentRunFailure.harnessId}". Known harnesses: ${agentRunFailure.known.join(Separator.Comma)}.`
      case AgentRunProblem.HarnessUnavailable:
        return `"${agentRunFailure.harnessId}" needs the executable "${agentRunFailure.command}", but it is not installed or not on your PATH.`
      case AgentRunProblem.OptionUnavailable:
        return `"${agentRunFailure.harnessId}" offers no ${agentRunFailure.configId} "${agentRunFailure.value}". It offers: ${agentRunFailure.offered.join(Separator.Comma) || 'nothing'}.`
      default:
        return agentRunFailure satisfies never
    }
  }

  constructor(agentRunFailure: AgentRunFailure, options?: Pick<AppErrorOptions, 'cause'>) {
    super(`agent-${agentRunFailure.problem}`, AgentRunError.describe(agentRunFailure), options)
    this.agentRunFailure = agentRunFailure
  }
}
