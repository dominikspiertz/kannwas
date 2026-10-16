import { AppError } from '../../../shared/errors'
import type { InitStoreErrorInput } from './init.types'

export class InitStoreError extends AppError {
  readonly rollbackCause?: Error

  static describeReason(reason: unknown) {
    return reason instanceof Error ? reason.message : String(reason)
  }

  static describe({ cause, rollbackCause, storeLocation }: InitStoreErrorInput) {
    const failure = `Kannwas could not set up its store (${storeLocation}): ${InitStoreError.describeReason(cause)}.`

    if (rollbackCause === undefined) {
      return `${failure} Nothing was changed. Fix the problem and run "kannwas init" again.`
    }

    return `${failure} It could not undo its changes either: ${rollbackCause.message}. Remove the .kannwas directory by hand and run "kannwas init" again.`
  }

  constructor(input: InitStoreErrorInput) {
    super('init-store-failed', InitStoreError.describe(input), { cause: input.cause })
    this.rollbackCause = input.rollbackCause
  }
}
