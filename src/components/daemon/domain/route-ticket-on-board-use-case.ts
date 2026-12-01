import { fingerprintBoardTicket } from '../../board'
import { holdJudgment } from '../../run'
import { createBoardComment } from './board-comment-service'
import type { RouteTicketOnBoardInput } from './route-ticket-on-board-use-case.types'

const defaultAuthor = 'kannwas'

const movedTicketNote =
  'The ticket was changed on the board while the agent worked, so it was not moved. A person decides what happens next.'

/**
 * Writes what a run decided to the board: the ticket moves to the stage it was routed to, and the
 * run's report is left as a comment. A ticket a person changed while the agent worked is not moved,
 * so their change is not lost: the comment says so, and the answer is false, so the run keeps the
 * ticket in its stage and the next tick adopts the change. The board is written before the store, so
 * a write that fails closes the run as failed with the ticket where it was, and one that works but
 * is not stored is adopted as a move on the next tick.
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
  const isTicketUntouched =
    boardTicket !== undefined && fingerprintBoardTicket(boardTicket) === ticket.boardFingerprint
  const isMoveSkipped = judgment.stage !== undefined && !isTicketUntouched
  const comment = createBoardComment(isMoveSkipped ? holdJudgment(judgment) : judgment, run)

  await board.updateTicket(projectDir, {
    author: agentName ?? defaultAuthor,
    comment: isMoveSkipped ? `${comment}\n\n${movedTicketNote}` : comment,
    id: ticket.externalId,
    status: isMoveSkipped ? undefined : judgment.stage?.label,
  })

  return !isMoveSkipped
}
