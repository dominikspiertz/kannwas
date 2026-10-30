import type { Store } from '../../../db'
import { createTicket, findTicketByExternalId, updateTicket } from '../../ticket'
import { judgeBoardMove, summarizeBoardMoves } from './board-move-service'
import type { ApplyBoardMoveResult, JudgeBoardMoveResult } from './board-move-service.types'
import { BoardMoveState } from './board-move-service.types'
import type { ReconcileBoardInput, ReconcileBoardResult } from './reconcile-use-case.types'

const applyBoardMove = (
  store: Store,
  judgeBoardMoveResult: JudgeBoardMoveResult
): ApplyBoardMoveResult => {
  switch (judgeBoardMoveResult.state) {
    case BoardMoveState.Create:
      return {
        state: judgeBoardMoveResult.state,
        ticket: createTicket(store, judgeBoardMoveResult.payload),
      }
    case BoardMoveState.Move:
    case BoardMoveState.Refresh:
      return {
        state: judgeBoardMoveResult.state,
        ticket: updateTicket(store, judgeBoardMoveResult.ticket.id, judgeBoardMoveResult.payload),
      }
    case BoardMoveState.Unchanged:
    case BoardMoveState.Unmapped:
      return judgeBoardMoveResult
    default:
      return judgeBoardMoveResult satisfies never
  }
}

/**
 * Board to Kannwas, read-only towards the board. A board ticket without a ticket becomes one, in
 * the stage of its column. A move on the board, over any number of stages, is taken over into the
 * ticket.
 */
export const reconcileBoard = async (
  store: Store,
  { board, now, projectDir, stages }: ReconcileBoardInput
): Promise<ReconcileBoardResult> => {
  const boardTickets = await board.snapshot(projectDir)

  const judgeBoardMoveResults = boardTickets.map(boardTicket =>
    judgeBoardMove({
      boardTicket,
      now,
      stages,
      ticket: findTicketByExternalId(store, boardTicket.id),
    })
  )

  const applyBoardMoveResults = judgeBoardMoveResults.map(judgeBoardMoveResult =>
    applyBoardMove(store, judgeBoardMoveResult)
  )

  return summarizeBoardMoves(applyBoardMoveResults)
}
