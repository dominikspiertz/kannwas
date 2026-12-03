import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { foreignValue } from '../../../shared/utils/testing/foreign-value'
import { createTestBoard, createTestBoardTicket } from './board.fixtures'
import * as BoardMoveService from './board-move-service'
import { reconcileBoard } from './reconcile-use-case'

describe('reconcile-use-case', () => {
  const projectDir = '/project'
  const stages = [{ id: 'first', label: 'First' }]

  let now: number
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']

  beforeEach(() => {
    now = freezeClock()
    ;({ db, tempDir } = createDb())
  })

  afterEach(async () => {
    restoreClock()
    await destroyDb({ db, tempDir })
  })

  describe('reconcileBoard', () => {
    it('counts no ticket for a value outside the known set', async () => {
      const foreignInput = { state: foreignValue } as never
      spyOn(BoardMoveService, 'judgeBoardMove').mockReturnValueOnce(foreignInput)
      const board = createTestBoard({ tickets: [createTestBoardTicket()] })

      const foreignResult = await reconcileBoard(db, { board, now, projectDir, stages })

      expect(foreignResult).toEqual({
        adoptedTickets: [],
        movedTickets: [],
        refreshedTickets: [],
        unmappedBoardTickets: [],
      })
    })
  })
})
