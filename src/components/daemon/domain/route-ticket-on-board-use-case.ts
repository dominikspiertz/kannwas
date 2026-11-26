import { fingerprintBoardTicket } from '../../board'
import { createBoardComment } from './board-comment-service'
import type { RouteTicketOnBoardInput } from './route-ticket-on-board-use-case.types'

const defaultAuthor = 'kannwas'

const movedCardNote =
  'The card was changed on the board while the agent worked, so it was not moved. The change is taken over as it is.'

/**
 * Writes what a run decided to the board: the ticket moves to the stage it was routed to, and the
 * run's report is left as a comment. A card a person changed while the agent worked is not moved,
 * so their change is not lost: the comment says so, and the next tick adopts the change. The board
 * is written before the store, so a write that fails closes the run as failed with the ticket where
 * it was, and one that works but is not stored is adopted as a move on the next tick.
 */
export const routeTicketOnBoard = async ({
  agentName,
  board,
  judgment,
  projectDir,
  run,
  ticket,
}: RouteTicketOnBoardInput) => {
  const boardTicket = (await board.snapshot(projectDir)).find(({ id }) => id === ticket.externalId)
  const isCardUntouched =
    boardTicket !== undefined && fingerprintBoardTicket(boardTicket) === ticket.boardFingerprint
  const comment = createBoardComment(judgment, run)

  await board.updateTicket(projectDir, {
    author: agentName ?? defaultAuthor,
    comment: isCardUntouched ? comment : `${comment}\n\n${movedCardNote}`,
    id: ticket.externalId,
    status: isCardUntouched ? judgment.stage?.label : undefined,
  })
}
