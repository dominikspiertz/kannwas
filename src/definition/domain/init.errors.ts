import type { AppErrorOptions } from '../../shared/errors'
import { AppError } from '../../shared/errors'

export class InitStoreError extends AppError {
  constructor({ cause }: Pick<AppErrorOptions, 'cause'>) {
    const reason = cause instanceof Error ? cause.message : String(cause)

    super(
      'init-store-failed',
      `Kannwas wrote the project files, but could not set up its store: ${reason}. Fix the problem and run "kannwas up" to finish the setup.`,
      { cause }
    )
  }
}
