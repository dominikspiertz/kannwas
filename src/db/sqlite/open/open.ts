import { Database } from 'bun:sqlite'
import { drizzle } from 'drizzle-orm/bun-sqlite'
import type { OpenDbOptions } from './open.types'

export const openDb = (path: string, { readOnly = false }: OpenDbOptions = {}) => {
  const database = new Database(path, { create: !readOnly, readonly: readOnly, strict: true })

  // Both persist in the file, so they write its header; a file a writer made has them already.
  if (!readOnly) {
    database.run('PRAGMA auto_vacuum = INCREMENTAL')
    database.run('PRAGMA journal_mode = WAL')
  }

  database.run('PRAGMA foreign_keys = ON')
  database.run('PRAGMA synchronous = NORMAL')
  database.run('PRAGMA busy_timeout = 5000')
  database.run('PRAGMA trusted_schema = OFF')

  return drizzle(database)
}
