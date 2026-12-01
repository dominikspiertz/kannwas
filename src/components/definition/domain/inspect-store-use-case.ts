import type { OpenStoreOptions } from '../../../db'
import { closeStore, locateStore, openStore, storeExists } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import { findCurrentDefinition } from '../data-access'
import type { InspectStoreResult } from './inspect-store-use-case.types'
import { StoreState } from './inspect-store-use-case.types'
import { explainStoreFailure } from './store-failure-service'

const readCurrentDefinition = (projectDir: FilePath, options?: OpenStoreOptions) => {
  const store = openStore(projectDir, options)

  try {
    return findCurrentDefinition(store)
  } finally {
    closeStore(store)
  }
}

/**
 * Whether the store of a project can be used: the file is there, no other process holds it and
 * its tables answer. The store is closed again, so the caller opens it for itself, with the same
 * options. A read-only inspection leaves the file as it is, and a writer does not hold it up.
 */
export const inspectStore = async (
  projectDir: FilePath,
  options?: OpenStoreOptions
): Promise<InspectStoreResult> => {
  const storeLocation = locateStore(projectDir)

  if (!(await storeExists(projectDir))) {
    return { state: StoreState.Missing, storeLocation }
  }

  try {
    return {
      currentDefinition: readCurrentDefinition(projectDir, options),
      state: StoreState.Ready,
    }
  } catch (cause) {
    return explainStoreFailure({ cause, storeLocation })
  }
}
