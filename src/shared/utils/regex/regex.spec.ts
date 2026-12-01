import { describe, expect, it } from 'bun:test'
import {
  lineStartPattern,
  lowercaseSlugPattern,
  numberPattern,
  pathPattern,
  sha256HexPattern,
  threeDashLinePattern,
  trailingParenthesesPattern,
  trailingSpacesPattern,
  trailingStopPattern,
  uuidPattern,
  whitespacePattern,
} from './regex'

const mark = '#'
const sha256HexLength = 64
const halfHashLength = 32

describe('regex', () => {
  describe('whitespacePattern', () => {
    it.each([
      ['a run of mixed whitespace', 'a \t\n b', 'a#b'],
      ['a non-breaking space', 'a b', 'a#b'],
      ['each run apart', 'a  b  c', 'a#b#c'],
      ['nothing in a text without whitespace', 'ab', 'ab'],
    ])('replaces %s', (_, text, expected) => {
      const replaced = text.replaceAll(whitespacePattern, mark)
      expect(replaced).toBe(expected)
    })
  })

  describe('trailingSpacesPattern', () => {
    it.each([
      ['the spaces that end each line', 'a  \nb ', 'a#\nb#'],
      ['no space inside a line', 'a b', 'a b'],
      ['no tab that ends a line', 'a\t', 'a\t'],
    ])('replaces %s', (_, text, expected) => {
      const replaced = text.replaceAll(trailingSpacesPattern, mark)
      expect(replaced).toBe(expected)
    })
  })

  describe('uuidPattern', () => {
    it.each([
      [
        'every uuid in a text',
        'run 0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b and 0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5c',
        'run # and #',
      ],
      [
        'no upper-case uuid',
        '0190A1B2-C3D4-7E5F-8A9B-0C1D2E3F4A5B',
        '0190A1B2-C3D4-7E5F-8A9B-0C1D2E3F4A5B',
      ],
      [
        'no uuid with a short group',
        '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5',
        '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5',
      ],
    ])('replaces %s', (_, text, expected) => {
      const replaced = text.replaceAll(uuidPattern, mark)
      expect(replaced).toBe(expected)
    })
  })

  describe('pathPattern', () => {
    it.each([
      ['an absolute path with what clings to it', 'open /tmp/a.ts: failed', 'open # failed'],
      ['a relative path', 'src/x.ts failed', '# failed'],
      ['a url', 'fetch https://example.com/a failed', 'fetch # failed'],
      ['a slash on its own', 'a / b', 'a # b'],
      ['nothing in a text without a slash', 'no path here', 'no path here'],
    ])('replaces %s', (_, text, expected) => {
      const replaced = text.replaceAll(pathPattern, mark)
      expect(replaced).toBe(expected)
    })
  })

  describe('numberPattern', () => {
    it.each([
      ['every run of digits', 'exit 127 after 30s', 'exit # after #s'],
      ['each side of a decimal point', '3.14', '#.#'],
      ['no sign', '-5', '-#'],
    ])('replaces %s', (_, text, expected) => {
      const replaced = text.replaceAll(numberPattern, mark)
      expect(replaced).toBe(expected)
    })
  })

  describe('threeDashLinePattern', () => {
    it.each([
      ['a line of three dashes between others', 'a\n---\nb', 'a\n#\nb'],
      ['every such line', '---\na\n---', '#\na\n#'],
      ['no line of four dashes', '----', '----'],
      ['no indented line', ' ---', ' ---'],
    ])('replaces %s', (_, text, expected) => {
      const replaced = text.replaceAll(threeDashLinePattern, mark)
      expect(replaced).toBe(expected)
    })
  })

  describe('trailingStopPattern', () => {
    it.each([
      ['the full stop that ends the text', 'Failed.', 'Failed#'],
      ['only the last of several stops', 'Failed...', 'Failed..#'],
      ['no stop inside the text', 'v1.2 failed', 'v1.2 failed'],
      ['no stop that ends a line inside the text', 'Failed.\nretry', 'Failed.\nretry'],
    ])('replaces %s', (_, text, expected) => {
      const replaced = text.replace(trailingStopPattern, mark)
      expect(replaced).toBe(expected)
    })
  })

  describe('trailingParenthesesPattern', () => {
    it.each([
      ['the parentheses that end the text', 'Bash(git:*)', 'Bash#'],
      ['everything from the first opening parenthesis', 'Tool(a)(b)', 'Tool#'],
      ['no parentheses followed by more text', 'Bash(git) now', 'Bash(git) now'],
      ['nothing in a text without parentheses', 'Read', 'Read'],
    ])('replaces %s', (_, text, expected) => {
      const replaced = text.replace(trailingParenthesesPattern, mark)
      expect(replaced).toBe(expected)
    })
  })

  describe('lowercaseSlugPattern', () => {
    it.each([
      ['a word', 'doing'],
      ['a start with a digit', '2nd-review'],
      ['a single character', 'a'],
      ['a trailing hyphen', 'review-'],
    ])('accepts %s', (_, text) => {
      const isSlug = lowercaseSlugPattern.test(text)
      expect(isSlug).toBe(true)
    })

    it.each([
      ['upper-case letters', 'Doing'],
      ['a start with a hyphen', '-first'],
      ['empty text', ''],
      ['a space', 'in progress'],
      ['a letter outside a to z', 'prüfen'],
      ['a line break after a slug', 'doing\n'],
    ])('refuses %s', (_, text) => {
      const isSlug = lowercaseSlugPattern.test(text)
      expect(isSlug).toBe(false)
    })
  })

  describe('sha256HexPattern', () => {
    it.each([
      ['64 lower-case hex digits', 'a'.repeat(sha256HexLength)],
      ['digits and letters a to f', `${'0'.repeat(halfHashLength)}${'f'.repeat(halfHashLength)}`],
    ])('accepts %s', (_, text) => {
      const isHash = sha256HexPattern.test(text)
      expect(isHash).toBe(true)
    })

    it.each([
      ['63 digits', 'a'.repeat(sha256HexLength - 1)],
      ['65 digits', 'a'.repeat(sha256HexLength + 1)],
      ['an upper-case digit', `A${'a'.repeat(sha256HexLength - 1)}`],
      ['a letter after f', `g${'a'.repeat(sha256HexLength - 1)}`],
      ['a line break after the digits', `${'a'.repeat(sha256HexLength)}\n`],
    ])('refuses %s', (_, text) => {
      const isHash = sha256HexPattern.test(text)
      expect(isHash).toBe(false)
    })
  })

  describe('lineStartPattern', () => {
    it.each([
      ['every line', 'a\nb', '#a\n#b'],
      ['an empty line', 'a\n\nb', '#a\n#\n#b'],
      ['a text of one line', 'a', '#a'],
    ])('replaces the start of %s', (_, text, expected) => {
      const replaced = text.replaceAll(lineStartPattern, mark)
      expect(replaced).toBe(expected)
    })
  })
})
