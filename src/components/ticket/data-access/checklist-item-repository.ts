import { asc, eq } from 'drizzle-orm'
import type { BunSQLiteDatabase } from 'drizzle-orm/bun-sqlite'
import type { ChecklistItem } from '../../../db/sqlite'
import { checklistItem } from '../../../db/sqlite'

export const createChecklistItem = (
  db: BunSQLiteDatabase,
  payload: typeof checklistItem.$inferInsert
) => db.insert(checklistItem).values(payload).returning().get()

export const satisfyChecklistItem = (
  db: BunSQLiteDatabase,
  id: ChecklistItem['id'],
  payload: Pick<typeof checklistItem.$inferInsert, 'satisfiedAt' | 'satisfiedByRun'>
) => db.update(checklistItem).set(payload).where(eq(checklistItem.id, id)).returning().get()

export const findChecklistItemsByTicketId = (
  db: BunSQLiteDatabase,
  ticketId: ChecklistItem['ticketId']
) =>
  db
    .select()
    .from(checklistItem)
    .where(eq(checklistItem.ticketId, ticketId))
    .orderBy(asc(checklistItem.ordinal))
    .all()
