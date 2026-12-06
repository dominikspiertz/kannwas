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

  const missingExecutables = harnessLookups.flatMap(({ missingExecutable, harnessId }) =>
    missingExecutable ? [{ harnessId, missingExecutable }] : []
  )

  if (missingExecutables.length === 0) {
    const harnessIds = harnessLookups.map(({ harnessId }) => harnessId)

    return {
      state: CheckState.Ok,
      summary: `Every harness is installed (${harnessIds.join(Separator.Comma)}).`,
    }
  }

  return {
    fix: missingExecutables
      .map(
        ({ missingExecutable, harnessId }) =>
          `Install "${missingExecutable}" and put it on your PATH, for the agents on ${harnessId}.`
      )
      .join(Separator.Newline),
    state: CheckState.Failed,
    summary: 'A harness executable is not installed.',
  }
}
