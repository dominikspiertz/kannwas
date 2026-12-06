import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { adoptDefinition } from '../../definition'
import { createTestDefinition } from '../../definition/data-access/definition.fixtures'
import { createRun } from '../../run'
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
  let now: number

  beforeEach(() => {
    ;({ db, tempDir } = createDb())
    now = freezeClock()
    ticket = createTicket(db, createTestTicket())
  })

  afterEach(async () => {
    restoreClock()
    await destroyDb({ db, tempDir })
  })

  describe('createChecklistItem', () => {
    it('creates a checklist item that is then found by its ticket', () => {
      const checklistItem = createTestChecklistItem({ ticketId: ticket.id })

      createChecklistItem(db, checklistItem)
      const checklistItemsByTicketId = findChecklistItemsByTicketId(db, ticket.id)

      expect(checklistItemsByTicketId).toEqual([checklistItem])
    })
  })

  // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
  describe('findChecklistItemsByTicketId', () => {
    it('orders checklist items by ordinal rather than insertion order', () => {
      const second = createTestChecklistItem({ ordinal: 2, ticketId: ticket.id })
      const first = createTestChecklistItem({ ordinal: 1, ticketId: ticket.id })

      createChecklistItem(db, second)
      createChecklistItem(db, first)
      const checklistItemsByTicketId = findChecklistItemsByTicketId(db, ticket.id)

      expect(checklistItemsByTicketId).toEqual([first, second])
    })

    it('finds no checklist items for a ticket that has none', () => {
      const checklistItemsByTicketId = findChecklistItemsByTicketId(db, 'missing')
      expect(checklistItemsByTicketId).toEqual([])
    })
  })

  describe('satisfyChecklistItem', () => {
    it('satisfies a checklist item, recording which run ticked it', () => {
      const checklistItem = createTestChecklistItem({ ticketId: ticket.id })

      createChecklistItem(db, checklistItem)
      const definitionPayload = createTestDefinition()
      adoptDefinition(db, definitionPayload)
      const run = createRun(
        db,
        createTestRun({ definitionHash: definitionPayload.hash, ticketId: ticket.id })
      )

      const update = { satisfiedAt: now, satisfiedByRun: run.id }
      const satisfied = satisfyChecklistItem(db, checklistItem.id, update)

      expect(satisfied).toEqual({ ...checklistItem, ...update })
    })
  })
})
