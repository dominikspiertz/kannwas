import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { createTestBoard, createTestBoardTicket } from '../../board/domain/board.fixtures'
import { createTestConfig } from '../../definition/domain/config.fixtures'
import { findTicketByExternalId } from '../../ticket'
import { runTick } from './run-tick-use-case'

describe('run-tick-use-case', () => {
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

  describe('runTick', () => {
    it('adopts a task that appeared on the board', async () => {
      const boardTicket = createTestBoardTicket({ status: firstStage?.label })
      const board = createTestBoard({ tickets: [boardTicket] })

      await runTick(db, { board, now, projectDir, stages })

      expect(findTicketByExternalId(db, boardTicket.id)).toBeDefined()
    })

    it('adopts a task that appears on a later tick', async () => {
      const boardTicket = createTestBoardTicket({ status: firstStage?.label })
      const tickets = [createTestBoardTicket({ status: firstStage?.label })]
      const board = createTestBoard({ tickets })
      await runTick(db, { board, now, projectDir, stages })
      tickets.push(boardTicket)

      await runTick(db, { board, now, projectDir, stages })

      expect(findTicketByExternalId(db, boardTicket.id)).toBeDefined()
    })
  })
})
