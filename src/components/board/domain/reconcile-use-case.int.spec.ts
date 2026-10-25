import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { createTestConfig } from '../../definition/domain/config.fixtures'
import { findTicketByExternalId } from '../../ticket'
import { createTestBoard, createTestBoardTicket } from './board.fixtures'
import { reconcileBoard } from './reconcile-use-case'

describe('reconcile-use-case', () => {
  const projectDir = '/project'
  const { stages } = createTestConfig()
  const [firstStage] = stages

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
    it('adopts a board ticket in the stage of its column', async () => {
      const boardTicket = createTestBoardTicket({ status: firstStage?.label })
      const board = createTestBoard({ tickets: [boardTicket] })

      await reconcileBoard(db, { board, now, projectDir, stages })

      expect(findTicketByExternalId(db, boardTicket.id)).toMatchObject({ stageId: firstStage?.id })
    })

    it('reports the tickets it adopted', async () => {
      const boardTicket = createTestBoardTicket({ status: firstStage?.label })
      const board = createTestBoard({ tickets: [boardTicket] })

      const { adoptedTickets } = await reconcileBoard(db, { board, now, projectDir, stages })

      expect(adoptedTickets.map(({ externalId }) => externalId)).toEqual([boardTicket.id])
    })

    it('adopts a board ticket only once', async () => {
      const board = createTestBoard({
        tickets: [createTestBoardTicket({ status: firstStage?.label })],
      })
      await reconcileBoard(db, { board, now, projectDir, stages })

      const { adoptedTickets } = await reconcileBoard(db, { board, now, projectDir, stages })

      expect(adoptedTickets).toEqual([])
    })

    it('leaves a board ticket in an unknown column alone', async () => {
      const boardTicket = createTestBoardTicket({ status: 'Nowhere' })
      const board = createTestBoard({ tickets: [boardTicket] })

      const { unmappedBoardTickets } = await reconcileBoard(db, { board, now, projectDir, stages })

      expect(unmappedBoardTickets).toEqual([boardTicket])
    })

    it('creates no ticket for a board ticket in an unknown column', async () => {
      const boardTicket = createTestBoardTicket({ status: 'Nowhere' })
      const board = createTestBoard({ tickets: [boardTicket] })

      await reconcileBoard(db, { board, now, projectDir, stages })

      expect(findTicketByExternalId(db, boardTicket.id)).toBeUndefined()
    })
  })
})
