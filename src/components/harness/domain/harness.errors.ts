import type { AppErrorOptions } from '../../../shared/errors'
import { AppError } from '../../../shared/errors'
import { Separator } from '../../../shared/utils'
import { isBinaryPath } from './binary-service'
import type { ExecutableMissingHarness, UnavailableHarness } from './harness.types'
import { HarnessProblem } from './harness.types'

export class HarnessUnavailableError extends AppError {
  readonly unavailableHarness: UnavailableHarness

  static describe(unavailableHarness: UnavailableHarness) {
    switch (unavailableHarness.problem) {
      case HarnessProblem.Unknown:
        return `No harness is called "${unavailableHarness.harnessId}". Known harnesses: ${unavailableHarness.known.join(Separator.Comma)}.`
      case HarnessProblem.Unlisted:
        return `"${unavailableHarness.harnessId}" is not listed under harnesses in the config.`
      case HarnessProblem.ExecutableMissing:
        return HarnessUnavailableError.describeExecutableMissing(unavailableHarness)
      case HarnessProblem.OptionUnavailable:
        return `"${unavailableHarness.harnessId}" offers no ${unavailableHarness.configId} "${unavailableHarness.value}". It offers: ${unavailableHarness.offered.join(Separator.Comma) || 'nothing'}.`
      default:
        return unavailableHarness satisfies never
    }
  }

  static describeExecutableMissing({ binary, executable, harnessId }: ExecutableMissingHarness) {
    if (!binary) {
      return `"${harnessId}" needs the executable "${executable}", but it is not installed or not on your PATH.`
    }

    return isBinaryPath(binary)
      ? `"${harnessId}" needs the executable "${executable}" at "${binary}", where its options.binary points, but no executable file is there.`
      : `"${harnessId}" needs the executable "${executable}", which its options.binary names "${binary}", but "${binary}" is not on your PATH.`
  }

  constructor(unavailableHarness: UnavailableHarness, options?: Pick<AppErrorOptions, 'cause'>) {
    super('harness-unavailable', HarnessUnavailableError.describe(unavailableHarness), options)
    this.unavailableHarness = unavailableHarness
  }
}
