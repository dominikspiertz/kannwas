import { fingerprintBoardTicket } from '../../board'
import { holdJudgment } from '../../run'
import { createBoardComment, defaultAuthor } from './board-comment-service'
import type { RouteTicketOnBoardInput } from './route-ticket-on-board-use-case.types'

const skippedMoveNote =
  'The ticket was not moved, because its column or assignee changed while the agent worked.'

/**
 * Moves the ticket on the board to the stage it was routed to and leaves the run's report as a
 * comment. A ticket whose column or assignees changed meanwhile is not moved, and the answer is
 * false. The board is written before the store, so a move that is not stored is adopted on the next
 * tick.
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
  const isFingerprintUnchanged =
    boardTicket !== undefined && fingerprintBoardTicket(boardTicket) === ticket.boardFingerprint
  const isMoveSkipped = judgment.stage !== undefined && !isFingerprintUnchanged
  const comment = createBoardComment(isMoveSkipped ? holdJudgment(judgment) : judgment, run)

  await board.updateTicket(projectDir, {
    author: agentName ?? defaultAuthor,
    comment: isMoveSkipped ? `${comment}\n\n${skippedMoveNote}` : comment,
    id: ticket.externalId,
    status: isMoveSkipped ? undefined : judgment.stage?.label,
  })

  return !isMoveSkipped
}
