import { describe, expect, it } from 'bun:test'
import { locateStore } from '../../db'
import { AppError } from '../../shared/errors'
import { InitStoreError } from './init.errors'

const storeLocation = locateStore('/project')

describe('init.errors', () => {
  describe('InitStoreError', () => {
    it('says the files were written, what failed and what to do', () => {
      const { message } = new InitStoreError({ cause: new Error('disk full'), storeLocation })

      expect(message).toBe(
        'Kannwas wrote the project files, but could not set up its store (/project/.kannwas/project.db): disk full. Fix the problem and run "kannwas up" to finish the setup.'
      )
    })

    it('names a reason that is not an Error too', () => {
      const { message } = new InitStoreError({ cause: 'locked', storeLocation })
      expect(message).toContain('): locked.')
    })

    it('is an AppError', () => {
      const error = new InitStoreError({ cause: new Error('x'), storeLocation })
      expect(error).toBeInstanceOf(AppError)
    })

    it('is operational and named init-store-failed', () => {
      const error = new InitStoreError({ cause: new Error('x'), storeLocation })
      expect(error).toMatchObject({ isCatastrophic: false, name: 'init-store-failed' })
    })

    it('keeps its cause', () => {
      const cause = new Error('x')

      const error = new InitStoreError({ cause, storeLocation })

      expect(error.cause).toBe(cause)
    })
  })
})
