import { Separator } from '../../../shared/utils'
import type { HarnessLookup } from './describe-harnesses-service.types'
import type { CheckResult } from './doctor.types'
import { CheckState } from './doctor.types'

/**
 * The harnesses cannot be checked while the config does not load.
 */
export const harnessesNotChecked: CheckResult = {
  state: CheckState.Skipped,
  summary: 'The config does not load, so it is not known which harnesses it lists.',
}

/**
 * The check result for the executables of the harnesses the config lists.
 */
export const describeHarnesses = (harnessLookups: HarnessLookup[]): CheckResult => {
  const missingExecutables = harnessLookups.flatMap(({ missingExecutable, harnessId }) =>
    missingExecutable ? [{ harnessId, missingExecutable }] : []
  )

  if (missingExecutables.length > 0) {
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

  const harnessIds = harnessLookups.map(({ harnessId }) => harnessId)

  return {
    state: CheckState.Ok,
    summary: `Every harness is installed (${harnessIds.join(Separator.Comma)}).`,
  }
}
