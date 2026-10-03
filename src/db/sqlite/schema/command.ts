import { sql } from 'drizzle-orm'
import { check, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import { ticket } from './ticket'

export const command = sqliteTable(
  'command',
  {
    consumedAt: integer('consumed_at'),
    createdAt: integer('created_at').notNull(),
    error: text('error'),
    id: text('id').primaryKey(),
    payload: text('payload'),
    ticketId: text('ticket_id').references(() => ticket.id),
    verb: text('verb').notNull(),
  },
  table => [
    check(
      'command_verb_check',
      sql`${table.verb} in ('poke', 'run', 'cancel', 'open_board', 'refresh', 'shutdown')`
    ),
    uniqueIndex('command_pending').on(table.createdAt).where(sql`${table.consumedAt} is null`),
  ]
)

export type Command = typeof command.$inferSelect
