import { AppError } from '../../../shared/errors'
import { appCommandName, Separator } from '../../../shared/utils'
import type { ConfigRefusedDefinition, RefusedAdoption } from './adopt-definition-use-case.types'
import { AdoptionState } from './adopt-definition-use-case.types'
import { InvalidConfigError } from './config.errors'
import { ConfigState } from './config.types'
import type { AgentFileProblem } from './resolve-agent-service.types'
import { AgentProblem } from './resolve-agent-service.types'

export class AdoptionRefusedError extends AppError {
  readonly refusedAdoption: RefusedAdoption

  static describeAgentProblem(agentFileProblem: AgentFileProblem) {
    switch (agentFileProblem.problem) {
      case AgentProblem.Duplicate:
        return `agent ${agentFileProblem.agent} is in several files (${agentFileProblem.fileNames.join(Separator.Comma)})`
      case AgentProblem.Invalid: {
        const issues = agentFileProblem.issues.map(({ message, path }) =>
          path ? `${path}: ${message}` : message
        )

        return `${agentFileProblem.fileName} is not a valid agent file (${issues.join(Separator.Semicolon)})`
      }
      case AgentProblem.Missing:
        return `agent ${agentFileProblem.agent} has no file with that id`
      case AgentProblem.UnlistedHarness:
        return `agent ${agentFileProblem.agent} runs on ${agentFileProblem.harness}, which config.yaml does not list under harnesses`
      default:
        return agentFileProblem satisfies never
    }
  }

  /**
   * An adoption runs on a store, and "kannwas init" refuses a project whose store holds an adopted
   * config, so a config that is gone is restored rather than created again.
   */
  static describeConfigRefusal({ unusableConfig }: ConfigRefusedDefinition) {
    if (unusableConfig.state === ConfigState.Missing) {
      return `The config file is gone. Restore config.yaml from version control, or move .${appCommandName}/project.db aside and run "${appCommandName} init" to start over.`
    }

    return InvalidConfigError.describe(unusableConfig)
  }

  static describe(refusedAdoption: RefusedAdoption) {
    switch (refusedAdoption.state) {
      case AdoptionState.AgentsRefused: {
        const problems = refusedAdoption.problems.map(AdoptionRefusedError.describeAgentProblem)

        return `The agent files cannot be used: ${problems.join(Separator.Comma)}.`
      }
      case AdoptionState.ConfigRefused:
        return AdoptionRefusedError.describeConfigRefusal(refusedAdoption)
      default:
        return refusedAdoption satisfies never
    }
  }

  constructor(refusedAdoption: RefusedAdoption) {
    super('adoption-refused', AdoptionRefusedError.describe(refusedAdoption))
    this.refusedAdoption = refusedAdoption
  }
}
