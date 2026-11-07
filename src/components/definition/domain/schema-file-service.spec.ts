import { describe, expect, it } from 'bun:test'
import { renderSchemaFile } from './schema-file-service'

describe('schema-file-service', () => {
  describe('renderSchemaFile', () => {
    it('renders the file shape: strict, with the policy section optional', () => {
      const text = renderSchemaFile()

      expect(JSON.parse(text)).toMatchObject({
        additionalProperties: false,
        required: ['board', 'stages', 'version'],
      })
    })

    it('ends with a newline', () => {
      const text = renderSchemaFile()
      expect(text.endsWith('\n')).toBe(true)
    })
  })
})
