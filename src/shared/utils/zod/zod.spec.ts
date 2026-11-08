import { describe, expect, it, spyOn } from 'bun:test'
import { YAML } from 'bun'
import { convertDurationToMs, durationSchema, jsonTextSchema, yamlTextSchema } from './zod'

const msPerSecond = 1000
const secondsPerQuarterHour = 900
const secondsPerTwoHours = 7200
const msPerQuarterHour = secondsPerQuarterHour * msPerSecond
const msPerTwoHours = secondsPerTwoHours * msPerSecond

describe('zod', () => {
  describe('jsonTextSchema', () => {
    it('reads a document', () => {
      const { data: document } = jsonTextSchema.safeParse('{"statuses":["a","b"]}')
      expect(document).toEqual({ statuses: ['a', 'b'] })
    })

    it('reports bad syntax as an issue with the parser message', () => {
      const { error: jsonError } = jsonTextSchema.safeParse('{"statuses":')

      expect(jsonError?.issues).toEqual([
        expect.objectContaining({ code: 'custom', message: expect.any(String) }),
      ])
    })

    it('rethrows an error that is not a syntax error', () => {
      spyOn(JSON, 'parse').mockImplementationOnce(() => {
        throw new TypeError('not json')
      })

      const parse = () => jsonTextSchema.safeParse('{}')

      expect(parse).toThrow(TypeError)
    })
  })

  describe('yamlTextSchema', () => {
    it('reads a document', () => {
      const { data: document } = yamlTextSchema.safeParse('statuses: [a, b]\n')
      expect(document).toEqual({ statuses: ['a', 'b'] })
    })

    it('reads empty text as null', () => {
      const { data: document } = yamlTextSchema.safeParse('')
      expect(document).toBeNull()
    })

    it('reports bad syntax as an issue with the parser message', () => {
      const { error: yamlError } = yamlTextSchema.safeParse('statuses: [\n')

      expect(yamlError?.issues).toEqual([
        expect.objectContaining({ code: 'custom', message: expect.any(String) }),
      ])
    })

    it('rethrows an error that is not a syntax error', () => {
      spyOn(YAML, 'parse').mockImplementationOnce(() => {
        throw new TypeError('not yaml')
      })

      const parse = () => yamlTextSchema.safeParse('a: 1')

      expect(parse).toThrow(TypeError)
    })
  })

  describe('durationSchema', () => {
    it.each([
      ['seconds', '30s'],
      ['hours', '2h'],
    ])('accepts %s', (_, text) => {
      const { success: isDuration } = durationSchema.safeParse(text)

      expect(isDuration).toBe(true)
    })

    it.each([
      ['a bare number', '15', 'has no unit'],
      ['a negative duration', '-5m', 'not a positive duration'],
      ['a zero duration', '0s', 'not a positive duration'],
      ['words', 'soon', 'not a positive duration'],
    ])('refuses %s', (_, text, message) => {
      const { error: durationError } = durationSchema.safeParse(text)

      expect(durationError?.issues[0]?.message).toContain(message)
    })
  })

  describe('convertDurationToMs', () => {
    it.each([
      ['15m', msPerQuarterHour],
      ['2h', msPerTwoHours],
      ['1s', msPerSecond],
    ])('turns %s into milliseconds', (duration, milliseconds) => {
      const converted = convertDurationToMs(duration)
      expect(converted).toBe(milliseconds)
    })

    it.each([['soon'], ['0s'], ['-5m']])(
      'refuses %s, which the schema never lets through',
      duration => {
        const convert = () => convertDurationToMs(duration)
        expect(convert).toThrow(`"${duration}" is not a positive duration.`)
      }
    )
  })
})
