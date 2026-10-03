import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const board = sqliteTable('board', {
  cursor: text('cursor'),
  lastSyncAt: integer('last_sync_at'),
})

export type BoardState = typeof board.$inferSelect
