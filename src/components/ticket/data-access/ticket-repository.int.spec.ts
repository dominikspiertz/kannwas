import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { createTestTicket } from './ticket.fixtures'
import { createTicket, findTicketById } from './ticket-repository'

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
})
