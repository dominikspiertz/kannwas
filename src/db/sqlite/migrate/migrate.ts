import type { BunSQLiteDatabase } from 'drizzle-orm/bun-sqlite'
import { migrate as drizzleMigrate } from 'drizzle-orm/bun-sqlite/migrator'

const migrationsFolder = `${import.meta.dir}/../migrations`

export const migrate = (db: BunSQLiteDatabase) => drizzleMigrate(db, { migrationsFolder })
