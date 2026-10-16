import type { BunSQLiteDatabase } from 'drizzle-orm/bun-sqlite'
import { board } from '../../../db/sqlite'

export const getBoardState = (db: BunSQLiteDatabase) => db.select().from(board).get()

export const saveBoardState = (db: BunSQLiteDatabase, payload: typeof board.$inferInsert) =>
  db.transaction(tx => {
    tx.delete(board).run()

    return tx.insert(board).values(payload).returning().get()
  })
