import { asc, eq, isNull } from 'drizzle-orm'
import type { BunSQLiteDatabase } from 'drizzle-orm/bun-sqlite'
import type { Command } from '../../../db/sqlite'
import { command } from '../../../db/sqlite'

export const enqueueCommand = (db: BunSQLiteDatabase, payload: typeof command.$inferInsert) =>
  db.insert(command).values(payload).returning().get()

export const dequeueNextCommand = (db: BunSQLiteDatabase, now: number) =>
  db.transaction(tx => {
    const next = tx
      .select()
      .from(command)
      .where(isNull(command.consumedAt))
      .orderBy(asc(command.createdAt), asc(command.id))
      .limit(1)
      .get()

    if (!next) {
      return
    }

    return tx
      .update(command)
      .set({ consumedAt: now })
      .where(eq(command.id, next.id))
      .returning()
      .get()
  })

export const recordCommandError = (
  db: BunSQLiteDatabase,
  id: Command['id'],
  error: (typeof command.$inferInsert)['error']
) => db.update(command).set({ error }).where(eq(command.id, id)).returning().get()
