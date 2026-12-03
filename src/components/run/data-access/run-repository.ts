import { and, asc, count, desc, eq, gte, isNull } from 'drizzle-orm'
import type { BunSQLiteDatabase } from 'drizzle-orm/bun-sqlite'
import type { Run } from '../../../db/sqlite'
import { RunOutcome, run, ticket } from '../../../db/sqlite'
import type { RunFilter } from './run-repository.types'

const createRunConditions = ({
  agent,
  definitionHash,
  outcome,
  stageId,
  startedFrom,
  ticketId,
}: RunFilter) =>
  and(
    agent ? eq(run.agent, agent) : undefined,
    definitionHash ? eq(run.definitionHash, definitionHash) : undefined,
    outcome ? eq(run.outcome, outcome) : undefined,
    stageId ? eq(run.stageId, stageId) : undefined,
    startedFrom ? gte(run.startedAt, startedFrom) : undefined,
    ticketId ? eq(run.ticketId, ticketId) : undefined
  )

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
 * The last two runs that failed of a ticket in a stage, newest first, always as a pair: two are what
 * it takes to tell a failure that repeats. A run that was cancelled in between is not one of them.
 * Runs that started in the same millisecond follow the order of their ids, which grow with time.
 */
export const findLatestFailedRunPairByTicketIdAndStageId = (
  db: BunSQLiteDatabase,
  ticketId: Run['ticketId'],
  stageId: Run['stageId']
): [lastRun?: Run, runBefore?: Run] => {
  const [lastRun, runBefore] = db
    .select()
    .from(run)
    .where(
      and(eq(run.ticketId, ticketId), eq(run.stageId, stageId), eq(run.outcome, RunOutcome.Failed))
    )
    .orderBy(desc(run.startedAt), desc(run.id))
    .limit(2)
    .all()

  return [lastRun, runBefore]
}

/**
 * The newest run of a ticket in any stage. Runs that started in the same millisecond follow the
 * order of their ids, which grow with time.
 */
export const findLatestRunByTicketId = (db: BunSQLiteDatabase, ticketId: Run['ticketId']) =>
  db
    .select()
    .from(run)
    .where(eq(run.ticketId, ticketId))
    .orderBy(desc(run.startedAt), desc(run.id))
    .limit(1)
    .get()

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

export const findRuns = (db: BunSQLiteDatabase, filter: RunFilter) =>
  db
    .select({
      agent: run.agent,
      closedAt: run.closedAt,
      id: run.id,
      outcome: run.outcome,
      stageId: run.stageId,
      startedAt: run.startedAt,
      stoppedAt: run.stoppedAt,
      stopReason: run.stopReason,
    })
    .from(run)
    .where(createRunConditions(filter))
    .orderBy(asc(run.startedAt), asc(run.id))
    .all()

/**
 * The newest runs that match, newest first, at most `limit` of them. Runs that started in the
 * same millisecond follow the order of their ids, which grow with time.
 */
export const findLatestRuns = (db: BunSQLiteDatabase, filter: RunFilter, limit: number) =>
  db
    .select({
      agent: run.agent,
      attempt: run.attempt,
      closedAt: run.closedAt,
      definitionHash: run.definitionHash,
      id: run.id,
      outcome: run.outcome,
      stageId: run.stageId,
      startedAt: run.startedAt,
      stoppedAt: run.stoppedAt,
      stopReason: run.stopReason,
      ticketExternalId: ticket.externalId,
    })
    .from(run)
    .innerJoin(ticket, eq(ticket.id, run.ticketId))
    .where(createRunConditions(filter))
    .orderBy(desc(run.startedAt), desc(run.id))
    .limit(limit)
    .all()
