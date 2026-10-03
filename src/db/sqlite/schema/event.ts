import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { run } from './run'

export const event = sqliteTable(
  'event',
  {
    at: integer('at').notNull(),
    id: text('id').primaryKey(),
    kind: text('kind').notNull(),
    payload: text('payload').notNull(),
    runId: text('run_id')
      .notNull()
      .references(() => run.id),
    seq: integer('seq').notNull(),
  },
  table => [
    check(
      'event_kind_check',
      sql`${table.kind} in ('message', 'thought', 'tool_call', 'tool_result', 'plan', 'report', 'board_write', 'note')`
    ),
    index('event_run').on(table.runId, table.seq),
    index('event_age').on(table.at),
  ]
)

export type Event = typeof event.$inferSelect
