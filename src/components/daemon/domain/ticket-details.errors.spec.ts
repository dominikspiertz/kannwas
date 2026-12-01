import { describe, expect, it } from 'bun:test'
import { AppError } from '../../../shared/errors'
import { CommandQueueError } from './queue.errors'
import { QueueProblem } from './queue.types'
import { TicketDetailsError } from './ticket-details.errors'

const ticketExternalId = 'TASK-9'

describe('ticket-details.errors', () => {
  describe('TicketDetailsError', () => {
    it('words an unknown ticket as "kannwas run" does', () => {
      const error = new TicketDetailsError(ticketExternalId)

      expect(error.message).toBe(
        CommandQueueError.describe({ problem: QueueProblem.UnknownTicket, ticketExternalId })
      )
    })

    it('is an AppError', () => {
      const error = new TicketDetailsError(ticketExternalId)
      expect(error).toBeInstanceOf(AppError)
    })
  })
})
