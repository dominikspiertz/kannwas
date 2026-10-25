import { closeStore, locateStore, openStore, storeExists } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import { findCurrentDefinition } from '../data-access'
import type { InspectStoreResult } from './inspect-store-use-case.types'
import { StoreState } from './inspect-store-use-case.types'
import { explainStoreFailure } from './store-failure-service'

const readCurrentDefinition = (projectDir: FilePath) => {
  const store = openStore(projectDir)

  try {
    return findCurrentDefinition(store)
  } finally {
    closeStore(store)
  }
}

/**
 * Whether the store of a project can be used: the file is there, no other process holds it and
 * its tables answer. The store is closed again, so the caller opens it for itself.
 */
export const inspectStore = async (projectDir: FilePath): Promise<InspectStoreResult> => {
  const storeLocation = locateStore(projectDir)

  if (!(await storeExists(projectDir))) {
    return { state: StoreState.Missing, storeLocation }
  }

  try {
    return { currentDefinition: readCurrentDefinition(projectDir), state: StoreState.Ready }
  } catch (cause) {
    return explainStoreFailure({ cause, storeLocation })
  }
}
