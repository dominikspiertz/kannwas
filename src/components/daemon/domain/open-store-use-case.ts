import { openStore as openDbStore } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import { inspectStore, StoreState } from '../../definition'
import { DaemonUnavailableError } from './daemon.errors'
import { DaemonProblem } from './daemon.types'

/**
 * The store of a project, once it is known to exist, to be free and to hold the tables.
 */
export const openStore = async (projectDir: FilePath) => {
  const storeInspection = await inspectStore(projectDir)

  switch (storeInspection.state) {
    case StoreState.Ready:
      return openDbStore(projectDir)
    case StoreState.Missing:
      throw new DaemonUnavailableError({
        problem: DaemonProblem.StoreMissing,
        storeLocation: storeInspection.storeLocation,
      })
    case StoreState.Locked:
      throw new DaemonUnavailableError({
        problem: DaemonProblem.StoreLocked,
        storeLocation: storeInspection.storeLocation,
      })
    case StoreState.Unreadable:
      throw new DaemonUnavailableError({
        cause: storeInspection.cause,
        problem: DaemonProblem.StoreUnusable,
        storeLocation: storeInspection.storeLocation,
      })
    default:
      return storeInspection satisfies never
  }
}
