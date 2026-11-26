import type { Store } from '../../../db'
import { TicketStatus } from '../../../db'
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

  // A ticket a run works on is left alone: the run writes its own move to the board before it settles,
  // and taking that over now would drop the stage and the rework count the run is about to store.
  // What changed meanwhile is taken over on the first tick after the run ends.
  const judgeBoardMoveResults = boardTickets.map(boardTicket => {
    const ticket = findTicketByExternalId(store, boardTicket.id)

    return ticket?.status === TicketStatus.Working
      ? { state: BoardMoveState.Unchanged }
      : judgeBoardMove({ boardTicket, now, stages, ticket })
  })

  const applyBoardMoveResults = judgeBoardMoveResults.map(judgeBoardMoveResult =>
    applyBoardMove(store, judgeBoardMoveResult)
  )

  return summarizeBoardMoves(applyBoardMoveResults)
}
