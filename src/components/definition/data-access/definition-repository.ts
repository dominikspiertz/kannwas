import { desc, eq } from 'drizzle-orm'
import type { BunSQLiteDatabase } from 'drizzle-orm/bun-sqlite'
import type { Definition } from '../../../db/sqlite'
import { definition } from '../../../db/sqlite'

export const putDefinitionIfAbsent = (
  db: BunSQLiteDatabase,
  payload: typeof definition.$inferInsert
) => db.insert(definition).values(payload).onConflictDoNothing().returning().get()

export const findDefinitionByHash = (db: BunSQLiteDatabase, hash: Definition['hash']) =>
  db.select().from(definition).where(eq(definition.hash, hash)).get()

export const adoptDefinition = (db: BunSQLiteDatabase, payload: typeof definition.$inferInsert) =>
  db
    .insert(definition)
    .values(payload)
    .onConflictDoUpdate({ set: { adoptedAt: payload.adoptedAt }, target: definition.hash })
    .returning()
    .get()

export const findCurrentDefinition = (db: BunSQLiteDatabase) =>
  db.select().from(definition).orderBy(desc(definition.adoptedAt)).limit(1).get()
