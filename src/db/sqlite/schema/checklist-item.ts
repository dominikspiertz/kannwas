import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { run } from './run'
import { ticket } from './ticket'

export const checklistItem = sqliteTable('checklist_item', {
  externalId: text('external_id').notNull(),
  id: text('id').primaryKey(),
  label: text('label').notNull(),
  ordinal: integer('ordinal').notNull(),
  satisfiedAt: integer('satisfied_at'),
  satisfiedByRun: text('satisfied_by_run').references(() => run.id),
  ticketId: text('ticket_id')
    .notNull()
    .references(() => ticket.id),
})

export type ChecklistItem = typeof checklistItem.$inferSelect
