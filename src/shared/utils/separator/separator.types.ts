/**
 * The characters that set one piece of text apart from the next, so a join, a split or a
 * placeholder names the character instead of repeating it.
 */
export const Separator = {
  BlankLine: '\n\n',
  Comma: ', ',
  Dash: '-',
  Middot: ' · ',
  Newline: '\n',
  Semicolon: '; ',
  Space: ' ',
  TwoSpaces: '  ',
} as const

export type Separator = (typeof Separator)[keyof typeof Separator]
