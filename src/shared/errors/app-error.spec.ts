import { describe, expect, it } from 'bun:test'
import { AppError } from './app-error'

describe('app-error', () => {
  describe('AppError', () => {
    it('is an Error carrying the given name and message', () => {
      const error = new AppError('lease-held', 'ticket is held')
      expect(error).toMatchObject({ message: 'ticket is held', name: 'lease-held' })
    })

    it('is operational unless it says otherwise', () => {
      const { isCatastrophic } = new AppError('lease-held', 'ticket is held')
      expect(isCatastrophic).toBe(false)
    })

    it('can be marked catastrophic', () => {
      const { isCatastrophic } = new AppError('store-corrupt', 'bad', { isCatastrophic: true })
      expect(isCatastrophic).toBe(true)
    })

    it('keeps the error that caused it', () => {
      const cause = new Error('disk full')

      const error = new AppError('store-corrupt', 'bad', { cause })

      expect(error.cause).toBe(cause)
    })

    it('is recognised as an Error', () => {
      const error = new AppError('lease-held', 'ticket is held')
      expect(error).toBeInstanceOf(Error)
    })
  })
})
