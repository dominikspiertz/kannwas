import { createBoardComment } from './board-comment-service'
import type { RouteTicketOnBoardInput } from './route-ticket-on-board-use-case.types'

const defaultAuthor = 'kannwas'

/**
 * Writes what a run decided to the board: the ticket moves to the stage it was routed to, and the
 * run's report is left as a comment. The board is written before the store, so a write that fails
 * closes the run as failed with the ticket where it was, and one that works but is not stored is
 * adopted as a move on the next tick.
 */
export const routeTicketOnBoard = async ({
  agentName,
  board,
  judgment,
  projectDir,
  run,
  ticket,
}: RouteTicketOnBoardInput) => {
  await board.updateTicket(projectDir, {
    author: agentName ?? defaultAuthor,
    comment: createBoardComment(judgment, run),
    id: ticket.externalId,
    status: judgment.stage?.label,
  })
}
