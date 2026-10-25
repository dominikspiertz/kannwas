import { CryptoHasher } from 'bun'
import canonicalize from 'canonicalize'
import { TicketStatus } from '../../../db'
import { createId } from '../../../shared/utils'
import type { Ticket } from '../../ticket'
import type { BoardTicket } from './board.types'
import type { CreateTicketPayloadInput } from './board-ticket-service.types'

/**
 * A hash of everything a board reports about a ticket, so a change on the board shows as a new value.
 */
export const fingerprintBoardTicket = (boardTicket: BoardTicket) => {
  const canonicalBoardTicket = canonicalize(boardTicket)

  if (!canonicalBoardTicket) {
    throw new Error('A board ticket must canonicalize to a string.')
  }

  return new CryptoHasher('sha256').update(canonicalBoardTicket).digest('hex')
}

/**
 * The ticket row for a board ticket Kannwas sees for the first time: it stays where the board put
 * it, belongs to a human, and the mirror holds what the board showed.
 */
export const createTicketPayload = ({
  boardTicket,
  now,
  stageId,
}: CreateTicketPayloadInput): Ticket => ({
  assignee: 'human',
  boardAssignee: boardTicket.assignees[0] ?? '',
  boardFingerprint: fingerprintBoardTicket(boardTicket),
  boardSeenAt: now,
  boardStageId: stageId,
  branch: null,
  createdAt: now,
  externalId: boardTicket.id,
  id: createId(),
  reworkCount: 0,
  stageId,
  status: TicketStatus.None,
  updatedAt: now,
})
