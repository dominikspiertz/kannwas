import { describe, expect, it } from 'bun:test'
import { AppError } from '../../shared/errors'
import { InitStoreError } from './init.errors'

describe('init.errors', () => {
  describe('InitStoreError', () => {
    it('says the files were written and what failed, and tells what to do', () => {
      const { message } = new InitStoreError({ cause: new Error('disk full') })

      expect(message).toBe(
        'Kannwas wrote the project files, but could not set up its store: disk full. Fix the problem and run "kannwas up" to finish the setup.'
      )
    })

    it('names a reason that is not an Error too', () => {
      const { message } = new InitStoreError({ cause: 'locked' })
      expect(message).toContain('could not set up its store: locked.')
    })

    it('is an operational AppError named init-store-failed that keeps its cause', () => {
      const cause = new Error('disk full')

      const error = new InitStoreError({ cause })

      expect(error).toBeInstanceOf(AppError)
      expect(error).toMatchObject({ cause, isCatastrophic: false, name: 'init-store-failed' })
    })
  })
})
