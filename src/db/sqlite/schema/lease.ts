import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { run } from './run'
import { ticket } from './ticket'

export const lease = sqliteTable(
  'lease',
  {
    acquiredAt: integer('acquired_at').notNull(),
    expiresAt: integer('expires_at').notNull(),
    lastHeartbeat: integer('last_heartbeat').notNull(),
    pid: integer('pid'),
    runId: text('run_id')
      .primaryKey()
      .references(() => run.id),
    ticketId: text('ticket_id')
      .notNull()
      .unique()
      .references(() => ticket.id),
  },
  table => [index('lease_expiry').on(table.expiresAt)]
)

export type Lease = typeof lease.$inferSelect
