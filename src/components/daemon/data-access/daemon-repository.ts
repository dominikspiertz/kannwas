import { and, eq, lt } from 'drizzle-orm'
import type { BunSQLiteDatabase } from 'drizzle-orm/bun-sqlite'
import type { Daemon } from '../../../db/sqlite'
import { daemon } from '../../../db/sqlite'

const daemonRowId = 1

type DaemonPayload = Omit<typeof daemon.$inferInsert, 'id'>

/**
 * Takes the lock when no daemon holds it or the holder's lock has expired. Returns nothing when a
 * live daemon holds it.
 */
export const claimDaemon = (db: BunSQLiteDatabase, payload: DaemonPayload) =>
  db
    .insert(daemon)
    .values({ ...payload, id: daemonRowId })
    .onConflictDoUpdate({
      set: payload,
      setWhere: lt(daemon.expiresAt, payload.lastHeartbeat),
      target: daemon.id,
    })
    .returning()
    .get()

export const findDaemon = (db: BunSQLiteDatabase) =>
  db.select().from(daemon).where(eq(daemon.id, daemonRowId)).get()

export const releaseDaemon = (db: BunSQLiteDatabase, pid: Daemon['pid']) =>
  db
    .delete(daemon)
    .where(and(eq(daemon.id, daemonRowId), eq(daemon.pid, pid)))
    .returning()
    .get()

export const renewDaemon = (
  db: BunSQLiteDatabase,
  pid: Daemon['pid'],
  payload: Pick<DaemonPayload, 'expiresAt' | 'lastHeartbeat'>
) =>
  db
    .update(daemon)
    .set(payload)
    .where(and(eq(daemon.id, daemonRowId), eq(daemon.pid, pid)))
    .returning()
    .get()
