import type { OpenStoreOptions } from '../../../db'
import { openStore as openDbStore } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import type { InspectStoreResult } from '../../definition'
import { StoreState } from '../../definition'
import { DaemonUnavailableError } from './daemon.errors'
import { DaemonProblem } from './daemon.types'

/**
 * The store of a project, once its inspection shows that it exists, is free and holds the tables.
 */
export const openStore = (
  projectDir: FilePath,
  inspectStoreResult: InspectStoreResult,
  options?: OpenStoreOptions
) => {
  switch (inspectStoreResult.state) {
    case StoreState.Ready:
      return openDbStore(projectDir, options)
    case StoreState.Missing:
      throw new DaemonUnavailableError({
        problem: DaemonProblem.StoreMissing,
        storeLocation: inspectStoreResult.storeLocation,
      })
    case StoreState.Locked:
      throw new DaemonUnavailableError({
        problem: DaemonProblem.StoreLocked,
        storeLocation: inspectStoreResult.storeLocation,
      })
    case StoreState.Unreadable:
      throw new DaemonUnavailableError({
        cause: inspectStoreResult.cause,
        problem: DaemonProblem.StoreUnusable,
        storeLocation: inspectStoreResult.storeLocation,
      })
    default:
      return inspectStoreResult satisfies never
  }
}
