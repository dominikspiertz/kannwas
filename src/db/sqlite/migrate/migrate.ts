import { isStandaloneExecutable } from 'bun'
import { getTableName, max } from 'drizzle-orm'
import { migrate as drizzleMigrate } from 'drizzle-orm/bun-sqlite/migrator'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { integer, sqliteTable } from 'drizzle-orm/sqlite-core'
import type { Store } from '../store/store.types'

const migrationsFolder = isStandaloneExecutable
  ? `${import.meta.dir}/migrations`
  : `${import.meta.dir}/../migrations`

/**
 * The table the drizzle migrator keeps of the migrations it applied. It sits here and not in
 * `schema/`, so `drizzle-kit` never generates it.
 */
const appliedMigration = sqliteTable('__drizzle_migrations', {
  createdAt: integer('created_at'),
})

export const migrate = (db: Store) => drizzleMigrate(db, { migrationsFolder })

/**
 * A migration that is still to apply to a store that already holds the data of an earlier one. A
 * store without a migration holds nothing to lose.
 */
export const shouldBackupBeforeMigrate = (db: Store) => {
  const migrationTable = db.$client
    .query('SELECT name FROM sqlite_master WHERE name = ?')
    .get(getTableName(appliedMigration))

  if (!migrationTable) {
    return false
  }

  const lastApplied = db
    .select({ createdAt: max(appliedMigration.createdAt) })
    .from(appliedMigration)
    .get()
  const lastAppliedAt = lastApplied?.createdAt

  if (typeof lastAppliedAt !== 'number') {
    return false
  }

  return readMigrationFiles({ migrationsFolder }).some(
    ({ folderMillis }) => folderMillis > lastAppliedAt
  )
}
