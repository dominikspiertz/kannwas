import type { AgentProviderId } from '../../agent'
import { findMissingExecutable, findProviderById } from '../../agent'
import { AgentsState, inspectAgents } from '../../definition'
import { describeHarnesses, harnessesNotChecked } from './describe-harnesses-service'
import type { HarnessLookup } from './describe-harnesses-service.types'
import type { CheckInput } from './doctor.types'

const lookUpHarness = (providerId: AgentProviderId): HarnessLookup => {
  const provider = findProviderById(providerId)
  const missingExecutable = provider && findMissingExecutable(provider)

  return { ...(missingExecutable && { missingExecutable }), providerId }
}

/**
 * Looks at the harness of every agent a stage names, once each.
 */
export const checkHarnesses = async ({ projectDir }: CheckInput) => {
  const inspectAgentsResult = await inspectAgents(projectDir)

  if (inspectAgentsResult.state !== AgentsState.Resolved) {
    return harnessesNotChecked
  }

  const providerIds = new Set(inspectAgentsResult.agents.map(({ provider }) => provider))

  return describeHarnesses([...providerIds].map(lookUpHarness))
}
