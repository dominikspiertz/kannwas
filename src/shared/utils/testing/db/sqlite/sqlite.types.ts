import type { openDb } from '../../../../../db/sqlite'

export interface Database {
  db: ReturnType<typeof openDb>
  dir: string
}

export type CreateDb = () => Database
export type DestroyDb = (db: Database) => Promise<void>
