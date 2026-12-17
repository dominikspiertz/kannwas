import { and, asc, count, desc, eq, gte, inArray, isNull, lt, notInArray } from 'drizzle-orm'
import type { BunSQLiteDatabase } from 'drizzle-orm/bun-sqlite'
import type { Event } from '../../../db/sqlite'
import { event, run, ticket } from '../../../db/sqlite'
import type { EventFilter } from './event-repository.types'

export const createEvent = (db: BunSQLiteDatabase, payload: typeof event.$inferInsert) =>
  db.insert(event).values(payload).returning().get()

export const countEventsByRunId = (db: BunSQLiteDatabase, runId: Event['runId']) =>
  db.select({ eventCount: count() }).from(event).where(eq(event.runId, runId)).get()

export const findEventByRunIdAndKind = (
  db: BunSQLiteDatabase,
  runId: Event['runId'],
  kind: Event['kind']
) =>
  db
    .select()
    .from(event)
    .where(and(eq(event.runId, runId), eq(event.kind, kind)))
    .limit(1)
    .get()

export const findEventsByRunId = (db: BunSQLiteDatabase, runId: Event['runId']) =>
  db.select().from(event).where(eq(event.runId, runId)).orderBy(asc(event.seq)).all()

/**
 * The newest events that match, newest first, at most `limit` of them. Events of the same
 * millisecond follow the order of their ids, which grow with time.
 */
export const findLatestEvents = (
  db: BunSQLiteDatabase,
  { agent, definitionHash, happenedFrom, kinds, runId, stageId, ticketId }: EventFilter,
  limit: number
) =>
  db
    .select({
      agent: run.agent,
      at: event.at,
      kind: event.kind,
      payload: event.payload,
      runId: event.runId,
      stageId: run.stageId,
      ticketExternalId: ticket.externalId,
    })
    .from(event)
    .innerJoin(run, eq(run.id, event.runId))
    .innerJoin(ticket, eq(ticket.id, run.ticketId))
    .where(
      and(
        agent ? eq(run.agent, agent) : undefined,
        definitionHash ? eq(run.definitionHash, definitionHash) : undefined,
        happenedFrom ? gte(event.at, happenedFrom) : undefined,
        kinds ? inArray(event.kind, kinds) : undefined,
        runId ? eq(event.runId, runId) : undefined,
        stageId ? eq(run.stageId, stageId) : undefined,
        ticketId ? eq(run.ticketId, ticketId) : undefined
      )
    )
    .orderBy(desc(event.at), desc(event.id))
    .limit(limit)
    .all()

export const removeEventsOfClosedRuns = (db: BunSQLiteDatabase, happenedBefore: Event['at']) => {
  const openRunIds = db.select({ id: run.id }).from(run).where(isNull(run.closedAt))

  db.delete(event)
    .where(and(lt(event.at, happenedBefore), notInArray(event.runId, openRunIds)))
    .run()
}
