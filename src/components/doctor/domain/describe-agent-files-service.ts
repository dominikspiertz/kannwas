import { Separator } from '../../../shared/utils'
import type { InspectAgentsResult, ResolvedAgents } from '../../definition'
import { AdoptionRefusedError, AgentsState } from '../../definition'
import type { CheckResult } from './doctor.types'
import { CheckState } from './doctor.types'

/**
 * The agent files cannot be checked while the config does not load.
 */
export const agentFilesNotChecked: CheckResult = {
  state: CheckState.Skipped,
  summary: 'The config does not load, so it is not known which agents the stages name.',
}

const describeResolvedAgents = ({ agents }: ResolvedAgents): CheckResult => {
  if (agents.length === 0) {
    return { state: CheckState.Ok, summary: 'No stage names an agent.' }
  }

  return {
    state: CheckState.Ok,
    summary: `Every agent a stage names has one valid file (${agents.length}).`,
  }
}

/**
 * The check result for the files of the agents the stages name.
 */
export const describeAgentFiles = (inspectAgentsResult: InspectAgentsResult): CheckResult => {
  switch (inspectAgentsResult.state) {
    case AgentsState.ConfigUnusable:
      return agentFilesNotChecked
    case AgentsState.Resolved:
      return describeResolvedAgents(inspectAgentsResult)
    case AgentsState.Unresolved:
      return {
        fix: inspectAgentsResult.problems
          .map(AdoptionRefusedError.describeAgentProblem)
          .join(Separator.Newline),
        state: CheckState.Failed,
        summary: 'The agent files cannot be used.',
      }
    default:
      return inspectAgentsResult satisfies never
  }
}
