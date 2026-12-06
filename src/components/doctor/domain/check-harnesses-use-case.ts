import { ConfigState, inspectConfig } from '../../definition'
import type { HarnessId } from '../../harness'
import { findHarnessById, findMissingExecutable } from '../../harness'
import { describeHarnesses, harnessesNotChecked } from './describe-harnesses-service'
import type { HarnessLookup } from './describe-harnesses-service.types'
import type { CheckInput } from './doctor.types'

const lookUpHarness = (harnessId: HarnessId): HarnessLookup => {
  const harness = findHarnessById(harnessId)
  const missingExecutable = harness && findMissingExecutable(harness)

  return { ...(missingExecutable && { missingExecutable }), harnessId }
}

/**
 * Looks at the executables of every harness the config lists, whether an agent runs on it or not:
 * a listed harness no agent uses is fine, so it can be tried and switched to.
 */
export const checkHarnesses = async ({ projectDir }: CheckInput) => {
  const inspectConfigResult = await inspectConfig(projectDir)

  if (inspectConfigResult.state !== ConfigState.Loaded) {
    return harnessesNotChecked
  }

  return describeHarnesses(inspectConfigResult.config.harnesses.map(({ id }) => lookUpHarness(id)))
}
