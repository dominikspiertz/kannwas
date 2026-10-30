import { eq } from 'drizzle-orm'
import type { BunSQLiteDatabase } from 'drizzle-orm/bun-sqlite'
import type { Ticket } from '../../../db/sqlite'
import { ticket } from '../../../db/sqlite'

export const createTicket = (db: BunSQLiteDatabase, payload: typeof ticket.$inferInsert) =>
  db.insert(ticket).values(payload).returning().get()

export const findTicketById = (db: BunSQLiteDatabase, id: Ticket['id']) =>
  db.select().from(ticket).where(eq(ticket.id, id)).get()

export const findTicketByExternalId = (db: BunSQLiteDatabase, externalId: Ticket['externalId']) =>
  db.select().from(ticket).where(eq(ticket.externalId, externalId)).get()

export const updateTicket = (
  db: BunSQLiteDatabase,
  id: Ticket['id'],
  payload: Partial<typeof ticket.$inferInsert>
) => db.update(ticket).set(payload).where(eq(ticket.id, id)).returning().get()
