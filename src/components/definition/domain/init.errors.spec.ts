import { describe, expect, it } from 'bun:test'
import { locateStore } from '../../../db'
import { AppError } from '../../../shared/errors'
import { InitStoreError } from './init.errors'

const storeLocation = locateStore('/project')

describe('init.errors', () => {
  describe('InitStoreError', () => {
    it('says what failed, that nothing was changed and what to do', () => {
      const { message } = new InitStoreError({ cause: new Error('disk full'), storeLocation })

      expect(message).toBe(
        'Kannwas could not set up its store (/project/.kannwas/project.db): disk full. Nothing was changed. Fix the problem and run "kannwas init" again.'
      )
    })

    it('says what could not be undone and what to do by hand', () => {
      const { message } = new InitStoreError({
        cause: new Error('disk full'),
        rollbackCause: new Error('permission denied'),
        storeLocation,
      })

      expect(message).toBe(
        'Kannwas could not set up its store (/project/.kannwas/project.db): disk full. It could not undo its changes either: permission denied. Remove the .kannwas directory by hand and run "kannwas init" again.'
      )
    })

    it('keeps the cause of a failed undo', () => {
      const rollbackCause = new Error('permission denied')

      const error = new InitStoreError({ cause: new Error('x'), rollbackCause, storeLocation })

      expect(error.rollbackCause).toBe(rollbackCause)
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
