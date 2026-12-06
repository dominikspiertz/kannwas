import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { createTestTicket } from './ticket.fixtures'
import {
  createTicket,
  findTicketByExternalId,
  findTicketById,
  findTicketsByStageIds,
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

  describe('createTicket', () => {
    it('creates a ticket that is then found by its id', () => {
      const payload = createTestTicket()

      createTicket(db, payload)
      const ticketById = findTicketById(db, payload.id)

      expect(ticketById).toEqual(payload)
    })
  })

  // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
  describe('findTicketById', () => {
    it('finds no ticket for an id that was never created', () => {
      const ticketById = findTicketById(db, 'missing')
      expect(ticketById).toBeUndefined()
    })
  })

  // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
  describe('findTicketByExternalId', () => {
    it('finds a ticket by the id its board gave it', () => {
      const payload = createTestTicket()
      createTicket(db, payload)

      const ticketByExternalId = findTicketByExternalId(db, payload.externalId)

      expect(ticketByExternalId).toEqual(payload)
    })

    it('finds no ticket for an external id that was never linked', () => {
      const ticketByExternalId = findTicketByExternalId(db, 'TASK-0')
      expect(ticketByExternalId).toBeUndefined()
    })

    it('finds a ticket by an id that differs from the one its board gave it only in case', () => {
      const payload = createTestTicket({ externalId: 'TASK-7' })
      createTicket(db, payload)

      const ticketByExternalId = findTicketByExternalId(db, 'task-7')

      expect(ticketByExternalId).toEqual(payload)
    })

    it('finds no ticket for an id that is only part of one', () => {
      createTicket(db, createTestTicket({ externalId: 'TASK-7' }))

      const ticketByExternalId = findTicketByExternalId(db, '7')

      expect(ticketByExternalId).toBeUndefined()
    })
  })

  describe('updateTicket', () => {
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

  // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
  describe('findTicketsByStageIds', () => {
    it('finds the tickets that stand in the given stages, oldest first', () => {
      const newer = createTestTicket({ createdAt: 2000, stageId: 'doing' })
      const older = createTestTicket({ createdAt: 1000, stageId: 'review' })
      createTicket(db, newer)
      createTicket(db, older)
      createTicket(db, createTestTicket({ stageId: 'done' }))

      const ticketsByStageIds = findTicketsByStageIds(db, ['doing', 'review'])

      expect(ticketsByStageIds).toEqual([older, newer])
    })
  })
})
