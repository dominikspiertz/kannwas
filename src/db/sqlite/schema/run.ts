import { sql } from 'drizzle-orm'
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { definition } from './definition'
import { RunOutcome, RunStopReason } from './run.types'
import { ticket } from './ticket'

const runStopReasons = sql.raw(
  Object.values(RunStopReason)
    .map(stopReason => `'${stopReason}'`)
    .join(', ')
)

const runOutcomes = sql.raw(
  Object.values(RunOutcome)
    .map(outcome => `'${outcome}'`)
    .join(', ')
)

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
    outcome: text('outcome').$type<RunOutcome>(),
    stageId: text('stage_id').notNull(),
    startedAt: integer('started_at').notNull(),
    stoppedAt: integer('stopped_at'),
    stopReason: text('stop_reason').$type<RunStopReason>(),
    ticketId: text('ticket_id')
      .notNull()
      .references(() => ticket.id),
  },
  table => [
    check('run_stop_reason_check', sql`${table.stopReason} in (${runStopReasons})`),
    check('run_outcome_check', sql`${table.outcome} in (${runOutcomes})`),
    index('run_ticket').on(table.ticketId, table.startedAt),
  ]
)

export type Run = typeof run.$inferSelect
