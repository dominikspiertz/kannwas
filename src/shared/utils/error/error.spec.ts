import { describe, expect, it } from 'bun:test'
import { convertToError } from './error'

describe('error', () => {
  describe('convertToError', () => {
    it('returns an Error as it is', () => {
      const error = new Error('disk full')
      const convertedError = convertToError(error)

      expect(convertedError).toBe(error)
    })

    it('wraps a thrown string in an Error with that message', () => {
      const error = convertToError('locked')
      expect(error).toMatchObject({ message: 'locked' })
    })

    it('wraps a thrown non-string in an Error', () => {
      const thrownNumber = 42

      const error = convertToError(thrownNumber)

      expect(error).toBeInstanceOf(Error)
    })
  })
})
