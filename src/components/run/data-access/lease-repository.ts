import { eq, lt } from 'drizzle-orm'
import type { BunSQLiteDatabase } from 'drizzle-orm/bun-sqlite'
import type { Lease } from '../../../db/sqlite'
import { lease } from '../../../db/sqlite'

export const claimLease = (db: BunSQLiteDatabase, payload: typeof lease.$inferInsert) =>
  db.insert(lease).values(payload).returning().get()

export const findLeaseByTicketId = (db: BunSQLiteDatabase, ticketId: Lease['ticketId']) =>
  db.select().from(lease).where(eq(lease.ticketId, ticketId)).get()

export const findLeases = (db: BunSQLiteDatabase) => db.select().from(lease).all()

export const findExpiredLeases = (db: BunSQLiteDatabase, now: number) =>
  db.select().from(lease).where(lt(lease.expiresAt, now)).all()

export const releaseLease = (db: BunSQLiteDatabase, runId: Lease['runId']) =>
  db.delete(lease).where(eq(lease.runId, runId)).returning().get()

export const renewLease = (
  db: BunSQLiteDatabase,
  runId: Lease['runId'],
  payload: Pick<typeof lease.$inferInsert, 'expiresAt' | 'lastHeartbeat'>
) => db.update(lease).set(payload).where(eq(lease.runId, runId)).returning().get()

export const removeExpiredLeases = (db: BunSQLiteDatabase, now: number) =>
  db.delete(lease).where(lt(lease.expiresAt, now)).returning().all()
