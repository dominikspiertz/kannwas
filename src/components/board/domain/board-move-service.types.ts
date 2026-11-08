import type { Config } from '../../definition'
import type { Ticket, updateTicket } from '../../ticket'
import type { BoardTicket } from './board.types'
import type { createTicketPayload } from './board-ticket-service'
import type { TicketPayloadInput } from './board-ticket-service.types'

export const BoardMoveState = {
  Create: 'create',
  Move: 'move',
  Refresh: 'refresh',
  Unchanged: 'unchanged',
  Unmapped: 'unmapped',
} as const

export type BoardMoveState = (typeof BoardMoveState)[keyof typeof BoardMoveState]

export interface JudgeBoardMoveInput extends Pick<TicketPayloadInput, 'boardTicket' | 'now'> {
  stages: Config['stages']
  ticket?: Ticket
}

/**
 * A board ticket without a ticket, in the column of a stage.
 */
export interface CreateBoardMove {
  payload: ReturnType<typeof createTicketPayload>
  state: typeof BoardMoveState.Create
}

/**
 * `Move`: the board put the ticket in another stage. `Refresh`: the stage is the same, but the
 * board ticket changed.
 */
export interface UpdateBoardMove {
  payload: Parameters<typeof updateTicket>[2]
  state: typeof BoardMoveState.Move | typeof BoardMoveState.Refresh
  ticket: Ticket
}

export interface UnchangedBoardMove {
  state: typeof BoardMoveState.Unchanged
}

/**
 * The column of the board ticket is no stage of the pipeline.
 */
export interface UnmappedBoardMove {
  boardTicket: BoardTicket
  state: typeof BoardMoveState.Unmapped
}

export type JudgeBoardMoveResult =
  | CreateBoardMove
  | UpdateBoardMove
  | UnchangedBoardMove
  | UnmappedBoardMove

export interface WrittenBoardMove {
  state: typeof BoardMoveState.Create | typeof BoardMoveState.Move | typeof BoardMoveState.Refresh
  ticket: Ticket
}

export type ApplyBoardMoveResult = WrittenBoardMove | UnchangedBoardMove | UnmappedBoardMove
