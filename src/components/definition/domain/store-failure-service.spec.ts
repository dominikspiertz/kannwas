import { describe, expect, it } from 'bun:test'
import { StoreState } from './inspect-store-use-case.types'
import { explainStoreFailure } from './store-failure-service'

describe('store-failure-service', () => {
  describe('explainStoreFailure', () => {
    const storeLocation = '/project/.kannwas/project.db'

    it('calls a SQLITE_BUSY failure a locked store', () => {
      const cause = Object.assign(new Error('database is locked'), { code: 'SQLITE_BUSY' })

      const explanation = explainStoreFailure({ cause, storeLocation })

      expect(explanation).toEqual({ cause, state: StoreState.Locked, storeLocation })
    })

    it('calls any other failure an unreadable store', () => {
      const cause = new Error('no such table: ticket')

      const explanation = explainStoreFailure({ cause, storeLocation })

      expect(explanation).toEqual({ cause, state: StoreState.Unreadable, storeLocation })
    })

    it('wraps a thrown value that is no Error', () => {
      const explanation = explainStoreFailure({ cause: 'broken', storeLocation })

      expect(explanation).toMatchObject({ cause: new Error('broken') })
    })
  })
})
