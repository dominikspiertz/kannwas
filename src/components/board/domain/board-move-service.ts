import { TicketStatus } from '../../../db'
import type {
  ApplyBoardMoveResult,
  JudgeBoardMoveInput,
  JudgeBoardMoveResult,
  WrittenBoardMove,
} from './board-move-service.types'
import { BoardMoveState } from './board-move-service.types'
import {
  createTicketBoardPayload,
  createTicketPayload,
  fingerprintBoardTicket,
} from './board-ticket-service'
import type { ReconcileBoardResult } from './reconcile-use-case.types'

const listWrittenTickets = (
  applyBoardMoveResults: ApplyBoardMoveResult[],
  state: WrittenBoardMove['state']
) =>
  applyBoardMoveResults.flatMap(applyBoardMoveResult =>
    'ticket' in applyBoardMoveResult && applyBoardMoveResult.state === state
      ? [applyBoardMoveResult.ticket]
      : []
  )

/**
 * What a board ticket means for Kannwas. The `board*` fields of its ticket hold the board ticket
 * Kannwas last saw. A column that differs from that one and from the ticket's stage is a move,
 * whatever its distance: Kannwas does not force an order on the board.
 */
export const judgeBoardMove = ({
  boardTicket,
  now,
  stages,
  ticket,
}: JudgeBoardMoveInput): JudgeBoardMoveResult => {
  const stage = stages.find(({ label }) => label === boardTicket.status)

  if (!stage) {
    return { boardTicket, state: BoardMoveState.Unmapped }
  }

  if (!ticket) {
    return {
      payload: createTicketPayload({ boardTicket, now, stageId: stage.id }),
      state: BoardMoveState.Create,
    }
  }

  if (fingerprintBoardTicket(boardTicket) === ticket.boardFingerprint) {
    return { state: BoardMoveState.Unchanged }
  }

  const payload = createTicketBoardPayload({ boardTicket, now, stageId: stage.id })

  if (stage.id === ticket.boardStageId || stage.id === ticket.stageId) {
    return { payload, state: BoardMoveState.Refresh, ticket }
  }

  // A ticket in a new stage starts fresh: a hold or the failures belonged to the stage it left,
  // and the reworks before a person stepped in stop counting.
  return {
    payload: {
      ...payload,
      failureCount: 0,
      reworkCount: 0,
      stageId: stage.id,
      status: TicketStatus.None,
    },
    state: BoardMoveState.Move,
    ticket,
  }
}

export const summarizeBoardMoves = (
  applyBoardMoveResults: ApplyBoardMoveResult[]
): ReconcileBoardResult => ({
  adoptedTickets: listWrittenTickets(applyBoardMoveResults, BoardMoveState.Create),
  movedTickets: listWrittenTickets(applyBoardMoveResults, BoardMoveState.Move),
  refreshedTickets: listWrittenTickets(applyBoardMoveResults, BoardMoveState.Refresh),
  unmappedBoardTickets: applyBoardMoveResults.flatMap(applyBoardMoveResult =>
    applyBoardMoveResult.state === BoardMoveState.Unmapped ? [applyBoardMoveResult.boardTicket] : []
  ),
})
