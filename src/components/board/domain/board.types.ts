import type { FilePath } from '../../../shared/utils'

export const BoardName = {
  BacklogMd: 'backlog-md',
} as const

export type BoardName = (typeof BoardName)[keyof typeof BoardName]

export interface BoardTool {
  executable: string
  minimumVersion: string
}

export const BoardSourceState = {
  Found: 'found',
  Invalid: 'invalid',
  Missing: 'missing',
} as const

export type BoardSourceState = (typeof BoardSourceState)[keyof typeof BoardSourceState]

export interface FoundBoardSource {
  state: typeof BoardSourceState.Found
  statuses: string[]
}

export interface InvalidBoardSource {
  message: string
  state: typeof BoardSourceState.Invalid
}

export interface MissingBoardSource {
  hint: string
  state: typeof BoardSourceState.Missing
}

export type InspectSourceResult = FoundBoardSource | InvalidBoardSource | MissingBoardSource

export interface AcceptanceCriteria {
  checkedCount: number
  totalCount: number
}

export interface BoardTicket {
  acceptanceCriteria: AcceptanceCriteria
  assignees: string[]
  id: string
  labels: string[]
  /**
   * The board's own label for the column, not a stage id.
   */
  status: string
  title: string
}

/**
 * What Kannwas changes on one ticket of the board in one write. Nothing else on the ticket is touched.
 */
export interface BoardTicketChange {
  /**
   * Who the comment is from: the display name of the agent that ran.
   */
  author: string
  /**
   * Added to the ticket as a comment, so the board keeps what each run reported.
   */
  comment: string
  id: BoardTicket['id']
  /**
   * The board's own label for the column the ticket moves to. Absent when the ticket stays.
   */
  status?: BoardTicket['status']
}

export interface Board {
  name: BoardName
  /**
   * Present when the board is driven through an executable on this machine.
   */
  tool?: BoardTool
  inspectSource: (projectDir: FilePath) => Promise<InspectSourceResult>
  /**
   * Every ticket on the board. Throws BoardUnavailableError when the source or the executable cannot be used.
   */
  snapshot: (projectDir: FilePath) => Promise<BoardTicket[]>
  /**
   * Writes the change to the ticket of the board. Throws BoardUnavailableError when the executable
   * cannot be used or refuses the change.
   */
  updateTicket: (projectDir: FilePath, payload: BoardTicketChange) => Promise<void>
}

export const BoardProblem = {
  SourceInvalid: 'source-invalid',
  SourceMissing: 'source-missing',
  ToolBroken: 'tool-broken',
  ToolMissing: 'tool-missing',
  ToolTooOld: 'tool-too-old',
  Unknown: 'unknown',
} as const

export type BoardProblem = (typeof BoardProblem)[keyof typeof BoardProblem]

export interface ToolMissingBoard {
  problem: typeof BoardProblem.ToolMissing
  tool: BoardTool
}

export interface ToolBrokenBoard {
  message: string
  problem: typeof BoardProblem.ToolBroken
  tool: BoardTool
}

export interface ToolTooOldBoard {
  problem: typeof BoardProblem.ToolTooOld
  tool: BoardTool
  version: string
}

export interface SourceMissingBoard {
  boardName: Board['name']
  hint: string
  problem: typeof BoardProblem.SourceMissing
}

export interface SourceInvalidBoard {
  boardName: Board['name']
  message: string
  problem: typeof BoardProblem.SourceInvalid
}

export interface UnknownBoard {
  boardName: string
  problem: typeof BoardProblem.Unknown
}

export type UnavailableBoard =
  | ToolMissingBoard
  | ToolBrokenBoard
  | ToolTooOldBoard
  | SourceMissingBoard
  | SourceInvalidBoard
  | UnknownBoard

export interface CreateTestBoardOptions extends Partial<Pick<Board, 'name' | 'tool'>> {
  source?: InspectSourceResult
  tickets?: BoardTicket[]
}
