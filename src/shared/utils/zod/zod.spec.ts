import { describe, expect, it, spyOn } from 'bun:test'
import { YAML } from 'bun'
import { jsonTextSchema, yamlTextSchema } from './zod'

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
})
