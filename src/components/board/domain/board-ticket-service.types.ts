import type { Ticket } from '../../ticket'
import type { BoardTicket } from './board.types'

export interface TicketPayloadInput {
  boardTicket: BoardTicket
  now: number
  stageId: Ticket['stageId']
}
