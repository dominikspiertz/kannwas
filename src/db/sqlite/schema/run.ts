import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { definition } from './definition'
import { ticket } from './ticket'

export const run = sqliteTable(
  'run',
  {
    adapter: text('adapter').notNull(),
    agent: text('agent').notNull(),
    attempt: integer('attempt').notNull(),
    closedAt: integer('closed_at'),
    definitionHash: text('definition_hash')
      .notNull()
      .references(() => definition.hash),
    error: text('error'),
    id: text('id').primaryKey(),
    model: text('model').notNull(),
    outcome: text('outcome'),
    stageId: text('stage_id').notNull(),
    startedAt: integer('started_at').notNull(),
    stoppedAt: integer('stopped_at'),
    stopReason: text('stop_reason'),
    ticketId: text('ticket_id')
      .notNull()
      .references(() => ticket.id),
  },
  table => [
    check(
      'run_stop_reason_check',
      sql`${table.stopReason} in ('end_turn', 'max_turns', 'refusal', 'cancelled', 'error', 'stranded')`
    ),
    check(
      'run_outcome_check',
      sql`${table.outcome} in ('advanced', 'reworked', 'halted', 'failed')`
    ),
    index('run_ticket').on(table.ticketId, table.startedAt),
  ]
)

export type Run = typeof run.$inferSelect
