import { Glob } from 'bun'
import { resolveDbPath } from '../../../shared/utils'
import { migrate } from '../migrate'
import { openDb } from '../open'
import type { OpenStoreOptions, Store, StoreLocator } from './store.types'

export const openStore = (projectDir: StoreLocator, options?: OpenStoreOptions) =>
  openDb(resolveDbPath(projectDir), options)

export const migrateStore = (store: Store) => migrate(store)

export const closeStore = (store: Store) => {
  store.$client.close()
}

export const storeExists = async (projectDir: StoreLocator) =>
  Bun.file(resolveDbPath(projectDir)).exists()

export const locateStore = (projectDir: StoreLocator) => resolveDbPath(projectDir)

export const removeStore = async (projectDir: StoreLocator) => {
  const dbPath = resolveDbPath(projectDir)
  // the engine may keep companions beside the file (`<db>-*`); take whatever is there
  const storeFiles = await Array.fromAsync(
    new Glob(`${dbPath}{,-*}`).scan({ absolute: true, dot: true })
  ).catch((error: unknown) => {
    const isDirMissing = error instanceof Error && 'code' in error && error.code === 'ENOENT'

    if (isDirMissing) {
      return []
    }

    throw error
  })

  if (storeFiles.length > 0) {
    await Bun.$`rm -f ${storeFiles}`
  }
}
