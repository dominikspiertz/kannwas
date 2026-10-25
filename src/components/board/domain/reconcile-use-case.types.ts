import type { FilePath } from '../../../shared/utils'
import type { Config } from '../../definition'
import type { Ticket } from '../../ticket'
import type { Board, BoardTicket } from './board.types'

export interface ReconcileBoardInput {
  board: Board
  now: number
  projectDir: FilePath
  stages: Config['stages']
}

export interface ReconcileBoardResult {
  adoptedTickets: Ticket[]
  /**
   * Board tickets in a column that is no stage of the pipeline. Kannwas leaves them alone.
   */
  unmappedBoardTickets: BoardTicket[]
}
