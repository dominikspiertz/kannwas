import { AppError } from '../../../shared/errors'
import type { RefusedAdoption } from './adopt-definition-use-case.types'
import { AdoptionState } from './adopt-definition-use-case.types'
import { InvalidConfigError } from './config.errors'
import type { AgentFileProblem } from './resolve-agent-service.types'
import { AgentProblem } from './resolve-agent-service.types'

export class AdoptionRefusedError extends AppError {
  readonly refusedAdoption: RefusedAdoption

  static describeAgentProblem(agentFileProblem: AgentFileProblem) {
    switch (agentFileProblem.problem) {
      case AgentProblem.Duplicate:
        return `agent ${agentFileProblem.agent} is in several files (${agentFileProblem.fileNames.join(', ')})`
      case AgentProblem.Invalid:
        return `${agentFileProblem.fileName} is not a valid agent file`
      case AgentProblem.Missing:
        return `agent ${agentFileProblem.agent} has no file`
      default:
        return agentFileProblem satisfies never
    }
  }

  static describe(refusedAdoption: RefusedAdoption) {
    switch (refusedAdoption.state) {
      case AdoptionState.AgentsRefused: {
        const problems = refusedAdoption.problems.map(AdoptionRefusedError.describeAgentProblem)

        return `The agent files cannot be used: ${problems.join(', ')}.`
      }
      case AdoptionState.ConfigRefused:
        return InvalidConfigError.describe(refusedAdoption.unusableConfig)
      default:
        return refusedAdoption satisfies never
    }
  }

  constructor(refusedAdoption: RefusedAdoption) {
    super('adoption-refused', AdoptionRefusedError.describe(refusedAdoption))
    this.refusedAdoption = refusedAdoption
  }
}
