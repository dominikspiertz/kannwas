import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable } from 'drizzle-orm/sqlite-core'

/**
 * The lock of the daemon: at most one row, so at most one daemon writes to the store.
 */
export const daemon = sqliteTable(
  'daemon',
  {
    expiresAt: integer('expires_at').notNull(),
    id: integer('id').primaryKey(),
    lastHeartbeat: integer('last_heartbeat').notNull(),
    pid: integer('pid').notNull(),
    startedAt: integer('started_at').notNull(),
  },
  table => [check('daemon_singleton_check', sql`${table.id} = 1`)]
)

export type Daemon = typeof daemon.$inferSelect
