import type { BoardTicket } from './board.types'

export interface CreateTicketPayloadInput {
  boardTicket: BoardTicket
  now: number
  stageId: string
}
