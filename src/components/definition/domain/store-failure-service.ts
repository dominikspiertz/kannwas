import { convertToError } from '../../../shared/utils'
import type { LockedStore, UnreadableStore } from './inspect-store-use-case.types'
import { StoreState } from './inspect-store-use-case.types'
import type { ExplainStoreFailureInput } from './store-failure-service.types'

const isStoreLocked = (cause: unknown) =>
  cause instanceof Error && 'code' in cause && cause.code === 'SQLITE_BUSY'

/**
 * SQLite reports a store another process holds as SQLITE_BUSY. Anything else is a store that
 * cannot be read.
 */
export const explainStoreFailure = ({
  cause,
  storeLocation,
}: ExplainStoreFailureInput): LockedStore | UnreadableStore => {
  const error = convertToError(cause)

  if (isStoreLocked(cause)) {
    return { cause: error, state: StoreState.Locked, storeLocation }
  }

  return { cause: error, state: StoreState.Unreadable, storeLocation }
}
