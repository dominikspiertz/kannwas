import prettyMs from 'pretty-ms'
import { Separator } from '../separator'

/**
 * The values as one choice to make: `a, b or c`.
 */
export const formatAlternatives = (values: string[]) =>
  new Intl.ListFormat('en-GB', { type: 'disjunction' }).format(values)

export const formatDuration = (ms: number) => prettyMs(ms, { secondsDecimalDigits: 0 })

/**
 * Indented lines with every column but the last as wide as its widest cell, so the last column
 * may hold free text of any length.
 */
export const formatColumns = (rows: string[][]) =>
  rows.map(row => {
    const cells = row.map((cell, index) => {
      if (index === row.length - 1) {
        return cell
      }

      const columnWidth = Math.max(...rows.map(otherRow => Bun.stringWidth(otherRow[index] ?? '')))

      return `${cell}${Separator.Space.repeat(columnWidth - Bun.stringWidth(cell))}`
    })

    return `${Separator.TwoSpaces}${cells.join(Separator.TwoSpaces)}`
  })

/**
 * The text between an opening and a closing tag, or nothing for blank text so a join drops it.
 */
export const formatTaggedText = (tag: string, text: string) => {
  const trimmedText = text.trim()

  return trimmedText
    ? `<${tag}>${Separator.Newline}${trimmedText}${Separator.Newline}</${tag}>`
    : ''
}
