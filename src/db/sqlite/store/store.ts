import { Glob } from 'bun'
import { resolveDbPath } from '../../../shared/utils'
import { createBackup } from '../backup'
import { migrate, shouldBackupBeforeMigrate } from '../migrate'
import { openDb } from '../open'
import type { OpenStoreOptions, Store, StoreLocator } from './store.types'

export const openStore = (projectDir: StoreLocator, options?: OpenStoreOptions) =>
  openDb(resolveDbPath(projectDir), options)

/**
 * Applies the pending migrations. A store that holds the data of an earlier migration is copied
 * first, so a migration that goes wrong does not cost a person their history.
 */
export const migrateStore = async (store: Store) => {
  if (shouldBackupBeforeMigrate(store)) {
    await createBackup(store, Date.now())
  }

  migrate(store)
}

/**
 * What SQLite's own integrity check found wrong with the store: one sentence per problem, and
 * none when the store is sound.
 */
export const checkStoreIntegrity = (store: Store) => {
  const integrityCheckRows = store.$client.query('PRAGMA integrity_check').values()
  const findings = integrityCheckRows.flat().map(finding => `${finding}`)

  return findings.filter(finding => finding !== 'ok')
}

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
