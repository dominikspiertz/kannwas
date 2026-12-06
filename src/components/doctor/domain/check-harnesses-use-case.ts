import type { HarnessId } from '../../agent'
import { findHarnessById, findMissingExecutable } from '../../agent'
import { AgentsState, inspectAgents } from '../../definition'
import { describeHarnesses, harnessesNotChecked } from './describe-harnesses-service'
import type { HarnessLookup } from './describe-harnesses-service.types'
import type { CheckInput } from './doctor.types'

const lookUpHarness = (harnessId: HarnessId): HarnessLookup => {
  const harness = findHarnessById(harnessId)
  const missingExecutable = harness && findMissingExecutable(harness)

  return { ...(missingExecutable && { missingExecutable }), harnessId }
}

/**
 * Looks at the harness of every agent a stage names, once each.
 */
export const checkHarnesses = async ({ projectDir }: CheckInput) => {
  const inspectAgentsResult = await inspectAgents(projectDir)

  if (inspectAgentsResult.state !== AgentsState.Resolved) {
    return harnessesNotChecked
  }

  const harnessIds = new Set(inspectAgentsResult.agents.map(({ harness }) => harness))

  return describeHarnesses([...harnessIds].map(lookUpHarness))
}
