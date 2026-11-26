import type { FilePath } from '../../../shared/utils'
import type { Board } from '../../board'
import type { JudgedRun } from '../../run'

export interface RouteTicketOnBoardInput extends JudgedRun {
  board: Board
  projectDir: FilePath
}
