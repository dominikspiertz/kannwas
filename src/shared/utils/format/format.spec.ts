import { describe, expect, it } from 'bun:test'
import { Separator } from '../separator'
import { formatColumns, formatDuration } from './format'

const ninetySecondsMs = 90_000

describe('format', () => {
  describe('formatColumns', () => {
    it('indents each row and pads every column but the last to its widest cell', () => {
      const text = formatColumns([
        ['Stage', 'Runs', 'Note'],
        ['to-do', '12', 'a free text'],
      ]).join(Separator.Newline)

      expect(text).toMatchInlineSnapshot(`
        "  Stage  Runs  Note
          to-do  12    a free text"
      `)
    })
  })

  describe('formatDuration', () => {
    it('writes whole seconds', () => {
      const text = formatDuration(ninetySecondsMs)
      expect(text).toBe('1m 30s')
    })
  })
})
