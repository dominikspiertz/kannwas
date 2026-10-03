import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const ticket = sqliteTable(
  'ticket',
  {
    assignee: text('assignee').notNull(),
    boardAssignee: text('board_assignee').notNull(),
    boardFingerprint: text('board_fingerprint').notNull(),
    boardSeenAt: integer('board_seen_at').notNull(),
    boardStageId: text('board_stage_id').notNull(),
    branch: text('branch'),
    createdAt: integer('created_at').notNull(),
    externalId: text('external_id').notNull().unique(),
    id: text('id').primaryKey(),
    reworkCount: integer('rework_count').notNull(),
    stageId: text('stage_id').notNull(),
    status: text('status').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  table => [
    check(
      'ticket_status_check',
      sql`${table.status} in ('none', 'working', 'awaiting_human', 'blocked_external', 'errored', 'handed_off')`
    ),
    index('ticket_stage').on(table.stageId),
    index('ticket_status').on(table.status).where(sql`${table.status} != 'none'`),
  ]
)

export type Ticket = typeof ticket.$inferSelect
