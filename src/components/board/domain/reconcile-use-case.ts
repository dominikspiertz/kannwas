import type { Store } from '../../../db'
import { createTicket, findTicketByExternalId } from '../../ticket'
import { createTicketPayload } from './board-ticket-service'
import type { ReconcileBoardInput, ReconcileBoardResult } from './reconcile-use-case.types'

/**
 * Board to Kannwas, read-only towards the board: every board ticket without a ticket becomes one,
 * in the stage of its column.
 */
export const reconcileBoard = async (
  store: Store,
  { board, now, projectDir, stages }: ReconcileBoardInput
): Promise<ReconcileBoardResult> => {
  const boardTickets = await board.snapshot(projectDir)
  const newBoardTickets = boardTickets.filter(({ id }) => !findTicketByExternalId(store, id))

  const stagedBoardTickets = newBoardTickets.map(boardTicket => ({
    boardTicket,
    stage: stages.find(({ label }) => label === boardTicket.status),
  }))

  const adoptedTickets = stagedBoardTickets.flatMap(({ boardTicket, stage }) =>
    stage ? [createTicket(store, createTicketPayload({ boardTicket, now, stageId: stage.id }))] : []
  )

  const unmappedBoardTickets = stagedBoardTickets.flatMap(({ boardTicket, stage }) =>
    stage ? [] : [boardTicket]
  )

  return { adoptedTickets, unmappedBoardTickets }
}
