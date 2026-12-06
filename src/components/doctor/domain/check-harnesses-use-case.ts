import { ConfigState, inspectConfig } from '../../definition'
import type { RunAgentInput } from '../../harness'
import { findExecutables, findHarnessById } from '../../harness'
import { describeHarnesses, harnessesNotChecked } from './describe-harnesses-service'
import type { CheckInput } from './doctor.types'

/**
 * Looks at the executables of every harness the config lists, whether an agent runs on it or not:
 * a listed harness no agent uses is fine, so it can be tried and switched to. An id the registry
 * does not know is left out.
 */
export const checkHarnesses = async ({ projectDir }: CheckInput) => {
  const inspectConfigResult = await inspectConfig(projectDir)

  if (inspectConfigResult.state !== ConfigState.Loaded) {
    return harnessesNotChecked
  }

  return describeHarnesses(
    inspectConfigResult.config.harnesses.flatMap(
      ({ id, options }: RunAgentInput['harnesses'][number]) => {
        const harness = findHarnessById(id)

        return harness
          ? [{ ...findExecutables({ harness, options, projectDir }), harnessId: id }]
          : []
      }
    )
  )
}
