import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { count } from 'drizzle-orm'
import { board } from '../../../db/sqlite'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { createTestBoardState } from './board.fixtures'
import { getBoardState, saveBoardState } from './board-repository'

describe('board-repository', () => {
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']

  beforeEach(() => {
    ;({ db, tempDir } = createDb())
  })

  afterEach(async () => {
    await destroyDb({ db, tempDir })
  })

  describe('saveBoardState', () => {
    it('saves board state that is then read back', () => {
      const payload = createTestBoardState()

      saveBoardState(db, payload)
      const savedBoardState = getBoardState(db)

      expect(savedBoardState).toEqual(payload)
    })

    it('replaces the previous state rather than keeping a second row', () => {
      saveBoardState(db, createTestBoardState())
      saveBoardState(db, createTestBoardState())

      const [countRow] = db.select({ count: count() }).from(board).all()

      expect(countRow?.count).toBe(1)
    })
  })

  describe('getBoardState', () => {
    it('returns nothing when no board state has ever been saved', () => {
      const savedBoardState = getBoardState(db)
      expect(savedBoardState).toBeUndefined()
    })
  })
})
