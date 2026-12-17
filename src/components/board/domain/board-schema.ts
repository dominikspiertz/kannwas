import { z } from 'zod'
import { Separator } from '../../../shared/utils'
import { BoardName } from './board.types'

const boardNameMessage = `Expected one of the boards: ${Object.values(BoardName).join(Separator.Comma)}`

const backlogMdBoardSchema = z.strictObject({
  adapter: z
    .enum([BoardName.BacklogMd])
    .describe('Backlog.md, the board that keeps its tickets as Markdown files in the project.'),
})

export const boardSchema = z.discriminatedUnion(
  'adapter',
  [backlogMdBoardSchema],
  // the union reports an adapter it cannot match; every other issue keeps the text of zod
  { error: ({ code }) => (code === 'invalid_union' ? boardNameMessage : undefined) }
)
