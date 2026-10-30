import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { createTestTicket } from './ticket.fixtures'
import {
  createTicket,
  findTicketByExternalId,
  findTicketById,
  updateTicket,
} from './ticket-repository'

describe('ticket-repository', () => {
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']

  beforeEach(() => {
    ;({ db, tempDir } = createDb())
  })

  afterEach(async () => {
    await destroyDb({ db, tempDir })
  })

  it('creates a ticket that is then found by its id', () => {
    const payload = createTestTicket()

    createTicket(db, payload)
    const found = findTicketById(db, payload.id)

    expect(found).toEqual(payload)
  })

  it('finds no ticket for an id that was never created', () => {
    const found = findTicketById(db, 'missing')
    expect(found).toBeUndefined()
  })

  it('finds a ticket by the id its board gave it', () => {
    const payload = createTestTicket()
    createTicket(db, payload)

    const found = findTicketByExternalId(db, payload.externalId)

    expect(found).toEqual(payload)
  })

  it('finds no ticket for an external id that was never linked', () => {
    const found = findTicketByExternalId(db, 'TASK-0')
    expect(found).toBeUndefined()
  })

  it('updates only the columns it is given', () => {
    const payload = createTestTicket({ stageId: 'doing' })
    createTicket(db, payload)

    const updated = updateTicket(db, payload.id, { stageId: 'test' })

    expect(updated).toEqual({ ...payload, stageId: 'test' })
  })

  it('returns nothing for a ticket that was never created', () => {
    const updated = updateTicket(db, 'missing', { stageId: 'test' })
    expect(updated).toBeUndefined()
  })
})
