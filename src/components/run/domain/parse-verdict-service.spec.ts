import { describe, expect, it } from 'bun:test'
import { lineStartPattern } from '../../../shared/utils'
import { parseVerdict } from './parse-verdict-service'
import { VerdictKind, VerdictState } from './verdict.types'

const verdictBlock = {
  reason: 'The tests pass.',
  report: 'Implemented the login.',
  verdict: VerdictKind.Pass,
}
const verdictJson = JSON.stringify(verdictBlock, null, 2)
const longProseRepeats = 50_000

const fence = (text: string, info = 'json') => `\`\`\`${info}\n${text}\n\`\`\``

describe('parse-verdict-service', () => {
  describe('parseVerdict', () => {
    it('reads the verdict with the route of the ticket', () => {
      const message = fence(JSON.stringify({ ...verdictBlock, route_to: 'style' }))
      const parsedVerdict = parseVerdict(message)

      expect(parsedVerdict).toMatchObject({ verdict: { routeTo: 'style' } })
    })

    it('takes the last block that names a verdict, not a code sample after it', () => {
      const message = [
        fence(JSON.stringify({ ...verdictBlock, reason: 'first' })),
        fence(JSON.stringify({ ...verdictBlock, reason: 'last' })),
        fence('const answer = 42', 'ts'),
      ].join('\n\n')

      const parsedVerdict = parseVerdict(message)

      expect(parsedVerdict).toMatchObject({ verdict: { reason: 'last' } })
    })

    it.each([
      ['prose before the block', `All done.\n\n${fence(verdictJson)}`],
      ['Windows line breaks', `Done.\n\n${fence(verdictJson)}`.replaceAll('\n', '\r\n')],
      ['an earlier code sample', `${fence('const a = 1', 'ts')}\n\nDone.\n\n${fence(verdictJson)}`],
      ['a fence that is never closed', `Done.\n\n\`\`\`json\n${verdictJson}\n`],
      ['an indented fence', `   \`\`\`json\n   ${JSON.stringify(verdictBlock)}\n   \`\`\``],
      ['a tilde fence', `~~~json\n${verdictJson}\n~~~`],
      ['a fence without a language', fence(verdictJson, '')],
      ['an upper-case language', fence(verdictJson, 'JSON')],
      [
        'a block inside a nested list',
        `- a\n  - b\n\n${fence(verdictJson).replaceAll(lineStartPattern, '    ')}`,
      ],
      [
        'a fence inside the report',
        fence(JSON.stringify({ ...verdictBlock, report: '```sh\nbun test\n```' })),
      ],
      ['a key it does not know', fence(JSON.stringify({ ...verdictBlock, confidence: 0.9 }))],
      ['a very long reply', `${'Lorem ipsum. '.repeat(longProseRepeats)}\n\n${fence(verdictJson)}`],
    ])('reads a verdict with %s', (_description, message) => {
      const parsedVerdict = parseVerdict(message)
      expect(parsedVerdict).toMatchObject({ state: VerdictState.Found })
    })

    it.each([
      ['an empty message', ''],
      ['a message without a block', 'Done, everything works.'],
      ['a message that is only the object', JSON.stringify(verdictBlock)],
      ['an object with prose after it', `${JSON.stringify(verdictBlock)} Thanks!`],
      ['a block that names no verdict', fence('{"answer":42}')],
      ['a verdict in a code sample of another language', fence(verdictJson, 'ts')],
    ])('finds no verdict in %s', (_description, message) => {
      const parsedVerdict = parseVerdict(message)
      expect(parsedVerdict).toEqual({ state: VerdictState.Missing })
    })

    it.each([
      ['a block that is not JSON', fence('{"verdict": pass}')],
      ['a trailing comma', fence('{"verdict": "pass", "report": "r", "reason": "x",}')],
      ['an unknown verdict', fence(JSON.stringify({ ...verdictBlock, verdict: 'maybe' }))],
      ['a block without a reason', fence(JSON.stringify({ report: 'x', verdict: 'pass' }))],
    ])('refuses %s', (_description, message) => {
      const parsedVerdict = parseVerdict(message)
      expect(parsedVerdict).toMatchObject({ state: VerdictState.Invalid })
    })

    it('names the field that does not hold up', () => {
      const message = fence(JSON.stringify({ ...verdictBlock, verdict: 'maybe' }))
      const parsedVerdict = parseVerdict(message)

      expect(parsedVerdict).toMatchInlineSnapshot(`
        {
          "message": "verdict: Invalid option: expected one of "blocked"|"pass"|"question"|"rework"",
          "state": "invalid",
        }
      `)
    })
  })
})
