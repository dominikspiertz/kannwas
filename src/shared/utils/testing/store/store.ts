import { closeStore, openStore } from '../../../../db'
import type { WithStore } from './store.types'

/**
 * Opens the store of a project for one step of a test and closes it again, so the flow under test
 * opens its own store as it does outside a test.
 */
export const withStore: WithStore = (projectDir, callback) => {
  const store = openStore(projectDir)

  try {
    return callback(store)
  } finally {
    closeStore(store)
  }
}
