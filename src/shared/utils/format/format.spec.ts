import { describe, expect, it } from 'bun:test'
import { Separator } from '../separator'
import { formatAlternatives, formatColumns, formatDuration, formatTaggedText } from './format'

const ninetySecondsMs = 90_000

describe('format', () => {
  describe('formatAlternatives', () => {
    it('joins the values with commas and the last one with or', () => {
      const text = formatAlternatives(['project', 'board', 'agents'])
      expect(text).toBe('project, board or agents')
    })
  })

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

  describe('formatTaggedText', () => {
    it('sets the trimmed text off between an opening and a closing tag', () => {
      const text = formatTaggedText('ticket', '\nFix the login.\n')

      expect(text).toMatchInlineSnapshot(`
        "<ticket>
        Fix the login.
        </ticket>"
      `)
    })

    it('writes nothing for blank text', () => {
      const text = formatTaggedText('ticket', ' \n')
      expect(text).toBe('')
    })
  })
})
