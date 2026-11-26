import { asc, count, eq } from 'drizzle-orm'
import type { BunSQLiteDatabase } from 'drizzle-orm/bun-sqlite'
import type { Event } from '../../../db/sqlite'
import { event } from '../../../db/sqlite'

export const createEvent = (db: BunSQLiteDatabase, payload: typeof event.$inferInsert) =>
  db.insert(event).values(payload).returning().get()

export const countEventsByRunId = (db: BunSQLiteDatabase, runId: Event['runId']) =>
  db.select({ eventCount: count() }).from(event).where(eq(event.runId, runId)).get()

export const findEventsByRunId = (db: BunSQLiteDatabase, runId: Event['runId']) =>
  db.select().from(event).where(eq(event.runId, runId)).orderBy(asc(event.seq)).all()
