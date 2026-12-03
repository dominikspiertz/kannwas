import { Separator } from '../../../shared/utils'
import type { HarnessLookup } from './describe-harnesses-service.types'
import type { CheckResult } from './doctor.types'
import { CheckState } from './doctor.types'

/**
 * The harnesses cannot be checked while the agent files do not resolve.
 */
export const harnessesNotChecked: CheckResult = {
  state: CheckState.Skipped,
  summary: 'The agent files do not resolve, so it is not known which harnesses they name.',
}

/**
 * The check result for the executables of the harnesses the agents run on.
 */
export const describeHarnesses = (harnessLookups: HarnessLookup[]): CheckResult => {
  if (harnessLookups.length === 0) {
    return { state: CheckState.Skipped, summary: 'No stage runs an agent.' }
  }

  const missingExecutables = harnessLookups.flatMap(({ missingExecutable, providerId }) =>
    missingExecutable ? [{ missingExecutable, providerId }] : []
  )

  if (missingExecutables.length === 0) {
    const providerIds = harnessLookups.map(({ providerId }) => providerId)

    return {
      state: CheckState.Ok,
      summary: `Every harness is installed (${providerIds.join(Separator.Comma)}).`,
    }
  }

  return {
    fix: missingExecutables
      .map(
        ({ missingExecutable, providerId }) =>
          `Install "${missingExecutable}" and put it on your PATH, for the agents on ${providerId}.`
      )
      .join(Separator.Newline),
    state: CheckState.Failed,
    summary: 'A harness executable is not installed.',
  }
}
