import { resolveDbPath } from '../../../shared/utils'
import { migrate } from '../migrate'
import { openDb } from '../open'
import type { Store, StoreLocator } from './store.types'

export const openStore = (projectDir: StoreLocator) => openDb(resolveDbPath(projectDir))

export const migrateStore = (store: Store) => migrate(store)

export const closeStore = (store: Store) => {
  store.$client.close()
}

export const storeExists = async (projectDir: StoreLocator) =>
  Bun.file(resolveDbPath(projectDir)).exists()

export const locateStore = (projectDir: StoreLocator) => resolveDbPath(projectDir)
