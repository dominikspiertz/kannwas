import type { locateStore } from '../../../db'
import type { AppErrorOptions } from '../../../shared/errors'

export interface InitStoreErrorInput extends Pick<AppErrorOptions, 'cause'> {
  rollbackCause?: Error
  storeLocation: ReturnType<typeof locateStore>
}
