import { describe, expect, it } from 'bun:test'
import { z } from 'zod'
import { BoardName } from './board.types'
import { boardSchema } from './board-schema'

describe('board-schema', () => {
  describe('boardSchema', () => {
    it('accepts backlog-md', () => {
      const { success } = boardSchema.safeParse({ adapter: BoardName.BacklogMd })
      expect(success).toBe(true)
    })

    it('refuses options on backlog-md, which takes none', () => {
      const { error } = boardSchema.safeParse({ adapter: BoardName.BacklogMd, options: {} })
      expect(error?.issues).toMatchObject([{ code: 'unrecognized_keys', keys: ['options'] }])
    })

    it.each([
      ['an unknown adapter', { adapter: 'trello' }],
      ['a missing adapter', {}],
    ])('names the boards for %s', (_, board) => {
      const { error } = boardSchema.safeParse(board)

      expect(error?.issues).toMatchObject([
        { message: 'Expected one of the boards: backlog-md', path: ['adapter'] },
      ])
    })

    it('keeps the text of zod for a board that is not a mapping', () => {
      const { error } = boardSchema.safeParse('backlog-md')
      expect(error?.issues).toMatchObject([{ code: 'invalid_type', expected: 'object' }])
    })

    it('publishes backlog-md as its own schema, keyed by a fixed adapter', () => {
      const published = z.toJSONSchema(boardSchema, { io: 'input' })

      expect(published).toMatchObject({
        oneOf: [{ additionalProperties: false, properties: { adapter: { enum: ['backlog-md'] } } }],
      })
    })
  })
})
