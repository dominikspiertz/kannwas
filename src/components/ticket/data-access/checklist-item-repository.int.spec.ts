import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { putDefinitionIfAbsent } from '../../definition'
import { createTestDefinition } from '../../definition/data-access/definition.fixtures'
import { startRun } from '../../run'
import { createTestRun } from '../../run/data-access/run.fixtures'
import { createTestChecklistItem } from './checklist-item.fixtures'
import {
  createChecklistItem,
  findChecklistItemsByTicketId,
  satisfyChecklistItem,
} from './checklist-item-repository'
import { createTestTicket } from './ticket.fixtures'
import { createTicket } from './ticket-repository'

describe('checklist-item-repository', () => {
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']
  let ticket: ReturnType<typeof createTicket>

  beforeEach(() => {
    ;({ db, tempDir } = createDb())
    ticket = createTicket(db, createTestTicket())
  })

  afterEach(async () => {
    await destroyDb({ db, tempDir })
  })

  it('creates a checklist item that is then found by its ticket', () => {
    const checklistItem = createTestChecklistItem({ ticketId: ticket.id })

    createChecklistItem(db, checklistItem)
    const found = findChecklistItemsByTicketId(db, ticket.id)

    expect(found).toEqual([checklistItem])
  })

  it('orders checklist items by ordinal rather than insertion order', () => {
    const second = createTestChecklistItem({ ordinal: 2, ticketId: ticket.id })
    const first = createTestChecklistItem({ ordinal: 1, ticketId: ticket.id })

    createChecklistItem(db, second)
    createChecklistItem(db, first)
    const found = findChecklistItemsByTicketId(db, ticket.id)

    expect(found).toEqual([first, second])
  })

  it('satisfies a checklist item, recording which run ticked it', () => {
    const checklistItem = createTestChecklistItem({ ticketId: ticket.id })

    createChecklistItem(db, checklistItem)
    const definitionPayload = createTestDefinition()
    putDefinitionIfAbsent(db, definitionPayload)
    const run = startRun(
      db,
      createTestRun({ definitionHash: definitionPayload.hash, ticketId: ticket.id })
    )

    const update = { satisfiedAt: 5000, satisfiedByRun: run.id }
    const satisfied = satisfyChecklistItem(db, checklistItem.id, update)

    expect(satisfied).toEqual({ ...checklistItem, ...update })
  })

  it('finds no checklist items for a ticket that has none', () => {
    const found = findChecklistItemsByTicketId(db, 'missing')
    expect(found).toEqual([])
  })
})
