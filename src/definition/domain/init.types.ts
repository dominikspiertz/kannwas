import type { locateStore } from '../../db'
import type { AppErrorOptions } from '../../shared/errors'

export interface InitStoreErrorInput extends Pick<AppErrorOptions, 'cause'> {
  storeLocation: ReturnType<typeof locateStore>
}
