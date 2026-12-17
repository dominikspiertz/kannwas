import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const definition = sqliteTable('definition', {
  adoptedAt: integer('adopted_at').notNull(),
  agentFiles: text('agent_files', { mode: 'json' }).$type<Record<string, string>>().notNull(),
  configFile: text('config_file').notNull(),
  firstSeenAt: integer('first_seen_at').notNull(),
  hash: text('hash').primaryKey(),
  projectPrompt: text('project_prompt').notNull().default(''),
  systemPrompt: text('system_prompt').notNull().default(''),
})

export type Definition = typeof definition.$inferSelect
