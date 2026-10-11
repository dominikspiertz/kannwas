import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { EventKind } from './event.types'
import { run } from './run'

const eventKinds = sql.raw(
  Object.values(EventKind)
    .map(kind => `'${kind}'`)
    .join(', ')
)

export const event = sqliteTable(
  'event',
  {
    at: integer('at').notNull(),
    id: text('id').primaryKey(),
    kind: text('kind').$type<EventKind>().notNull(),
    payload: text('payload').notNull(),
    runId: text('run_id')
      .notNull()
      .references(() => run.id),
    seq: integer('seq').notNull(),
  },
  table => [
    check('event_kind_check', sql`${table.kind} in (${eventKinds})`),
    index('event_run').on(table.runId, table.seq),
    index('event_age').on(table.at),
  ]
)

export type Event = typeof event.$inferSelect
