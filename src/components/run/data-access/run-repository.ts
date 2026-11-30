import { and, count, desc, eq, isNull } from 'drizzle-orm'
import type { BunSQLiteDatabase } from 'drizzle-orm/bun-sqlite'
import type { Run } from '../../../db/sqlite'
import { run } from '../../../db/sqlite'

export const createRun = (db: BunSQLiteDatabase, payload: typeof run.$inferInsert) =>
  db.insert(run).values(payload).returning().get()

export const stopRun = (
  db: BunSQLiteDatabase,
  id: Run['id'],
  payload: Pick<typeof run.$inferInsert, 'stopReason' | 'stoppedAt'>
) => db.update(run).set(payload).where(eq(run.id, id)).returning().get()

export const closeRun = (
  db: BunSQLiteDatabase,
  id: Run['id'],
  payload: Pick<typeof run.$inferInsert, 'closedAt' | 'error' | 'outcome'>
) => db.update(run).set(payload).where(eq(run.id, id)).returning().get()

export const findRunById = (db: BunSQLiteDatabase, id: Run['id']) =>
  db.select().from(run).where(eq(run.id, id)).get()

export const findOpenRunsByTicketId = (db: BunSQLiteDatabase, ticketId: Run['ticketId']) =>
  db
    .select()
    .from(run)
    .where(and(eq(run.ticketId, ticketId), isNull(run.closedAt)))
    .orderBy(desc(run.startedAt))
    .all()

/**
 * The last two runs of a ticket in a stage, newest first, always as a pair: two runs are what it
 * takes to tell a failure that repeats.
 */
export const findLatestRunPairByTicketIdAndStageId = (
  db: BunSQLiteDatabase,
  ticketId: Run['ticketId'],
  stageId: Run['stageId']
): [lastRun?: Run, runBefore?: Run] => {
  const [lastRun, runBefore] = db
    .select()
    .from(run)
    .where(and(eq(run.ticketId, ticketId), eq(run.stageId, stageId)))
    .orderBy(desc(run.startedAt))
    .limit(2)
    .all()

  return [lastRun, runBefore]
}

export const countRunsByTicketIdAndStageId = (
  db: BunSQLiteDatabase,
  ticketId: Run['ticketId'],
  stageId: Run['stageId']
) =>
  db
    .select({ runCount: count() })
    .from(run)
    .where(and(eq(run.ticketId, ticketId), eq(run.stageId, stageId)))
    .get()
