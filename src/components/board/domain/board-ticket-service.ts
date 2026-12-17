import { CryptoHasher } from 'bun'
import canonicalize from 'canonicalize'
import { TicketStatus } from '../../../db'
import { createId } from '../../../shared/utils'
import type { BoardTicket } from './board.types'
import type { TicketPayloadInput } from './board-ticket-service.types'

/**
 * A hash of the column and the assignees, the only changes on the board that stop a run's move.
 */
export const fingerprintBoardTicket = ({ assignees, status }: BoardTicket) => {
  const canonicalBoardTicket = canonicalize({ assignees, status })

  if (!canonicalBoardTicket) {
    throw new Error('A board ticket must canonicalize to a string.')
  }

  return new CryptoHasher('sha256').update(canonicalBoardTicket).digest('hex')
}

/**
 * The `board*` fields of a ticket: the stage, the assignee and a fingerprint of the board ticket
 * Kannwas saw, and when it saw it.
 */
export const createTicketBoardPayload = ({ boardTicket, now, stageId }: TicketPayloadInput) => ({
  boardAssignee: boardTicket.assignees[0] ?? '',
  boardFingerprint: fingerprintBoardTicket(boardTicket),
  boardSeenAt: now,
  boardStageId: stageId,
  updatedAt: now,
})

/**
 * The ticket for a board ticket Kannwas sees for the first time: it starts in the stage of the
 * board ticket's column and belongs to a human.
 */
export const createTicketPayload = ({ boardTicket, now, stageId }: TicketPayloadInput) => ({
  ...createTicketBoardPayload({ boardTicket, now, stageId }),
  assignee: 'human',
  createdAt: now,
  externalId: boardTicket.id,
  id: createId(),
  reworkCount: 0,
  stageId,
  status: TicketStatus.None,
})
