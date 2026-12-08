import { Separator } from '../../../shared/utils'
import { ExecutableState, isBinaryPath } from '../../harness'
import type { HarnessLookup } from './describe-harnesses-service.types'
import type { CheckResult } from './doctor.types'
import { CheckState } from './doctor.types'

const describeFixLines = ({ harnessId, ...harnessLookup }: HarnessLookup) => {
  switch (harnessLookup.state) {
    case ExecutableState.CommandMissing:
      return [
        `Install "${harnessLookup.executable}" and put it on your PATH, for the agents on ${harnessId}.`,
      ]
    case ExecutableState.DrivenExecutableMissing: {
      const { binary, executable } = harnessLookup

      if (!binary) {
        return [
          `Install "${executable}" and put it on your PATH, or point options.binary of ${harnessId} at the "${executable}" executable.`,
        ]
      }

      return [
        isBinaryPath(binary)
          ? `Point options.binary of ${harnessId} at the "${executable}" executable, which is not at "${binary}".`
          : `Put "${binary}" on your PATH, or point options.binary of ${harnessId} at the "${executable}" executable.`,
      ]
    }
    default:
      return []
  }
}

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
  const fixLines = harnessLookups.flatMap(describeFixLines)

  if (fixLines.length > 0) {
    return {
      fix: fixLines.join(Separator.Newline),
      state: CheckState.Failed,
      summary: 'A harness executable is missing.',
    }
  }

  const harnessIds = harnessLookups.map(({ harnessId }) => harnessId)

  return {
    state: CheckState.Ok,
    summary: `Every harness is installed (${harnessIds.join(Separator.Comma)}).`,
  }
}
