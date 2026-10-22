import { describe, expect, it } from 'bun:test'
import { convertToError } from './error'

describe('error', () => {
  describe('convertToError', () => {
    it('returns an Error as it is', () => {
      const error = new Error('disk full')
      expect(convertToError(error)).toBe(error)
    })

    it('wraps a thrown string in an Error with that message', () => {
      expect(convertToError('locked')).toMatchObject({ message: 'locked' })
    })

    it('wraps a thrown non-string in an Error', () => {
      const thrownNumber = 42

      const error = convertToError(thrownNumber)

      expect(error).toBeInstanceOf(Error)
    })
  })
})
