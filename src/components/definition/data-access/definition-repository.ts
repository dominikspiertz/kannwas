import { desc } from 'drizzle-orm'
import type { BunSQLiteDatabase } from 'drizzle-orm/bun-sqlite'
import { definition } from '../../../db/sqlite'

export const adoptDefinition = (db: BunSQLiteDatabase, payload: typeof definition.$inferInsert) =>
  db
    .insert(definition)
    .values(payload)
    .onConflictDoUpdate({ set: { adoptedAt: payload.adoptedAt }, target: definition.hash })
    .returning()
    .get()

export const findCurrentDefinition = (db: BunSQLiteDatabase) =>
  db.select().from(definition).orderBy(desc(definition.adoptedAt)).limit(1).get()
