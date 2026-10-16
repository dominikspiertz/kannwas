import { AppError } from '../../shared/errors'
import type { InitStoreErrorInput } from './init.types'

export class InitStoreError extends AppError {
  constructor({ cause, storeLocation }: InitStoreErrorInput) {
    const reason = cause instanceof Error ? cause.message : String(cause)

    super(
      'init-store-failed',
      `Kannwas wrote the project files, but could not set up its store (${storeLocation}): ${reason}. Fix the problem and run "kannwas up" to finish the setup.`,
      { cause }
    )
  }
}
