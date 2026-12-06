import type { AppErrorOptions } from '../../../shared/errors'
import { AppError } from '../../../shared/errors'
import { Separator } from '../../../shared/utils'
import type { UnavailableHarness } from './harness.types'
import { HarnessProblem } from './harness.types'

export class HarnessUnavailableError extends AppError {
  readonly unavailableHarness: UnavailableHarness

  static describe(unavailableHarness: UnavailableHarness) {
    switch (unavailableHarness.problem) {
      case HarnessProblem.Unknown:
        return `No harness is called "${unavailableHarness.harnessId}". Known harnesses: ${unavailableHarness.known.join(Separator.Comma)}.`
      case HarnessProblem.ExecutableMissing:
        return `"${unavailableHarness.harnessId}" needs the executable "${unavailableHarness.command}", but it is not installed or not on your PATH.`
      case HarnessProblem.OptionUnavailable:
        return `"${unavailableHarness.harnessId}" offers no ${unavailableHarness.configId} "${unavailableHarness.value}". It offers: ${unavailableHarness.offered.join(Separator.Comma) || 'nothing'}.`
      default:
        return unavailableHarness satisfies never
    }
  }

  constructor(unavailableHarness: UnavailableHarness, options?: Pick<AppErrorOptions, 'cause'>) {
    super('harness-unavailable', HarnessUnavailableError.describe(unavailableHarness), options)
    this.unavailableHarness = unavailableHarness
  }
}
