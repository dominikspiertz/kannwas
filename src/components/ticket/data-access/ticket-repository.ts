import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import type { BunSQLiteDatabase } from 'drizzle-orm/bun-sqlite'
import type { Ticket } from '../../../db/sqlite'
import { ticket } from '../../../db/sqlite'

export const createTicket = (db: BunSQLiteDatabase, payload: typeof ticket.$inferInsert) =>
  db.insert(ticket).values(payload).returning().get()

export const findTicketById = (db: BunSQLiteDatabase, id: Ticket['id']) =>
  db.select().from(ticket).where(eq(ticket.id, id)).get()

/**
 * A person types the id in any case, so the id matches whatever case the board spelled it in.
 */
export const findTicketByExternalId = (db: BunSQLiteDatabase, externalId: Ticket['externalId']) =>
  db.select().from(ticket).where(sql`lower(${ticket.externalId}) = lower(${externalId})`).get()

export const findTicketsByStageIds = (db: BunSQLiteDatabase, stageIds: Ticket['stageId'][]) =>
  db
    .select()
    .from(ticket)
    .where(inArray(ticket.stageId, stageIds))
    .orderBy(asc(ticket.createdAt))
    .all()

export const updateTicket = (
  db: BunSQLiteDatabase,
  id: Ticket['id'],
  payload: Partial<typeof ticket.$inferInsert>
) => db.update(ticket).set(payload).where(eq(ticket.id, id)).returning().get()

export const updateTicketInStage = (
  db: BunSQLiteDatabase,
  id: Ticket['id'],
  stageId: Ticket['stageId'],
  payload: Partial<typeof ticket.$inferInsert>
) =>
  db
    .update(ticket)
    .set(payload)
    .where(and(eq(ticket.id, id), eq(ticket.stageId, stageId)))
    .returning()
    .get()
