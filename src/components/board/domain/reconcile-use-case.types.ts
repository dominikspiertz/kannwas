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
  /**
   * Tickets created for board tickets Kannwas saw for the first time.
   */
  adoptedTickets: Ticket[]
  /**
   * Tickets the board moved to another stage, now in the stage of their column.
   */
  movedTickets: Ticket[]
  /**
   * Tickets whose column is unchanged but whose assignee, labels or title changed on the board.
   */
  refreshedTickets: Ticket[]
  /**
   * Board tickets in a column that is no stage of the pipeline. Kannwas leaves them alone.
   */
  unmappedBoardTickets: BoardTicket[]
}
