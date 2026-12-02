import type { AppErrorOptions } from '../../../shared/errors'
import { AppError } from '../../../shared/errors'
import type { AgentRunFailure } from './agent.types'
import { AgentRunProblem } from './agent.types'

export class AgentRunError extends AppError {
  readonly agentRunFailure: AgentRunFailure

  static describe(agentRunFailure: AgentRunFailure) {
    switch (agentRunFailure.problem) {
      case AgentRunProblem.UnknownProvider:
        return `No harness is called "${agentRunFailure.provider}". Known harnesses: ${agentRunFailure.known.join(', ')}.`
      case AgentRunProblem.ProviderUnavailable:
        return `"${agentRunFailure.provider}" needs the executable "${agentRunFailure.command}", but it is not installed or not on your PATH.`
      case AgentRunProblem.OptionUnavailable:
        return `"${agentRunFailure.provider}" offers no ${agentRunFailure.configId} "${agentRunFailure.value}". It offers: ${agentRunFailure.offered.join(', ') || 'nothing'}.`
      default:
        return agentRunFailure satisfies never
    }
  }

  constructor(agentRunFailure: AgentRunFailure, options?: Pick<AppErrorOptions, 'cause'>) {
    super(`agent-${agentRunFailure.problem}`, AgentRunError.describe(agentRunFailure), options)
    this.agentRunFailure = agentRunFailure
  }
}
