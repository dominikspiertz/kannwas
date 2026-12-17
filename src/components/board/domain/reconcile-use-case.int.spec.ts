import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { TicketStatus } from '../../../db'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { findTicketByExternalId, updateTicket } from '../../ticket'
import { createTestBoard, createTestBoardTicket } from './board.fixtures'
import type { Board } from './board.types'
import { reconcileBoard } from './reconcile-use-case'

describe('reconcile-use-case', () => {
  const projectDir = '/project'
  const firstStage = { id: 'first', label: 'First' }
  const secondStage = { id: 'second', label: 'Second' }
  const thirdStage = { id: 'third', label: 'Third' }
  const stages = [firstStage, secondStage, thirdStage]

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
      const boardTicket = createTestBoardTicket({ status: firstStage.label })
      const board = createTestBoard({ tickets: [boardTicket] })

      await reconcileBoard(db, { board, now, projectDir, stages })
      const ticket = findTicketByExternalId(db, boardTicket.id)

      expect(ticket).toMatchObject({ stageId: firstStage.id })
    })

    it('reports the tickets it adopted', async () => {
      const boardTicket = createTestBoardTicket({ status: firstStage.label })
      const board = createTestBoard({ tickets: [boardTicket] })

      const { adoptedTickets } = await reconcileBoard(db, {
        board,
        now,
        projectDir,
        stages,
      })

      const adoptedExternalIds = adoptedTickets.map(({ externalId }) => externalId)

      expect(adoptedExternalIds).toEqual([boardTicket.id])
    })

    it('adopts a board ticket only once', async () => {
      const board = createTestBoard({
        tickets: [createTestBoardTicket({ status: firstStage.label })],
      })
      await reconcileBoard(db, { board, now, projectDir, stages })

      const { adoptedTickets } = await reconcileBoard(db, {
        board,
        now,
        projectDir,
        stages,
      })

      expect(adoptedTickets).toEqual([])
    })

    it('leaves a board ticket in an unknown column alone', async () => {
      const boardTicket = createTestBoardTicket({ status: 'Nowhere' })
      const board = createTestBoard({ tickets: [boardTicket] })

      const { unmappedBoardTickets } = await reconcileBoard(db, {
        board,
        now,
        projectDir,
        stages,
      })

      expect(unmappedBoardTickets).toEqual([boardTicket])
    })

    it('creates no ticket for a board ticket in an unknown column', async () => {
      const boardTicket = createTestBoardTicket({ status: 'Nowhere' })
      const board = createTestBoard({ tickets: [boardTicket] })

      await reconcileBoard(db, { board, now, projectDir, stages })
      const ticket = findTicketByExternalId(db, boardTicket.id)

      expect(ticket).toBeUndefined()
    })

    describe('a ticket Kannwas already knows', () => {
      const reconcileTestBoard = (board: Board) =>
        reconcileBoard(db, { board, now, projectDir, stages })

      const adoptOnFirstStage = async () => {
        const boardTicket = createTestBoardTicket({ status: firstStage.label })
        const tickets = [boardTicket]
        const board = createTestBoard({ tickets })
        await reconcileTestBoard(board)

        return { board, boardTicket, tickets }
      }

      it('takes over a move of one stage forward', async () => {
        const { board, boardTicket, tickets } = await adoptOnFirstStage()
        tickets[0] = { ...boardTicket, status: secondStage.label }

        await reconcileTestBoard(board)
        const ticket = findTicketByExternalId(db, boardTicket.id)

        expect(ticket).toMatchObject({
          boardStageId: secondStage.id,
          stageId: secondStage.id,
        })
      })

      it('ends the failures of a ticket the board moved, which belonged to the stage it left', async () => {
        const { board, boardTicket, tickets } = await adoptOnFirstStage()
        const { id } = findTicketByExternalId(db, boardTicket.id) ?? { id: '' }
        updateTicket(db, id, { failureCount: 2, status: TicketStatus.Stalled })
        tickets[0] = { ...boardTicket, status: secondStage.label }

        await reconcileTestBoard(board)
        const ticket = findTicketByExternalId(db, boardTicket.id)

        expect(ticket?.failureCount).toBe(0)
      })

      it('ends the reworks of a ticket the board moved', async () => {
        const { board, boardTicket, tickets } = await adoptOnFirstStage()
        const { id } = findTicketByExternalId(db, boardTicket.id) ?? { id: '' }
        updateTicket(db, id, { reworkCount: 2 })
        tickets[0] = { ...boardTicket, status: secondStage.label }

        await reconcileTestBoard(board)
        const ticket = findTicketByExternalId(db, boardTicket.id)

        expect(ticket?.reworkCount).toBe(0)
      })

      it('leaves a ticket alone while a run works on it', async () => {
        const { board, boardTicket, tickets } = await adoptOnFirstStage()
        const { id } = findTicketByExternalId(db, boardTicket.id) ?? { id: '' }
        updateTicket(db, id, { status: TicketStatus.Working })
        tickets[0] = { ...boardTicket, status: secondStage.label }

        await reconcileTestBoard(board)
        const ticket = findTicketByExternalId(db, boardTicket.id)

        expect(ticket?.stageId).toBe(firstStage.id)
      })

      it('reports the ticket it moved', async () => {
        const { board, boardTicket, tickets } = await adoptOnFirstStage()
        tickets[0] = { ...boardTicket, status: secondStage.label }

        const { movedTickets } = await reconcileTestBoard(board)
        const movedExternalIds = movedTickets.map(({ externalId }) => externalId)

        expect(movedExternalIds).toEqual([boardTicket.id])
      })

      it('takes over a move back', async () => {
        const { board, boardTicket, tickets } = await adoptOnFirstStage()
        tickets[0] = { ...boardTicket, status: secondStage.label }
        await reconcileTestBoard(board)
        tickets[0] = { ...boardTicket, status: firstStage.label }

        await reconcileTestBoard(board)
        const ticket = findTicketByExternalId(db, boardTicket.id)

        expect(ticket).toMatchObject({
          stageId: firstStage.id,
        })
      })

      it('takes over a move over a stage', async () => {
        const { board, boardTicket, tickets } = await adoptOnFirstStage()
        tickets[0] = { ...boardTicket, status: thirdStage.label }

        await reconcileTestBoard(board)
        const ticket = findTicketByExternalId(db, boardTicket.id)

        expect(ticket).toMatchObject({
          boardStageId: thirdStage.id,
          stageId: thirdStage.id,
        })
      })

      it('refreshes the board fields when only the assignee changed', async () => {
        const { board, boardTicket, tickets } = await adoptOnFirstStage()
        tickets[0] = { ...boardTicket, assignees: ['@ramsay'] }

        await reconcileTestBoard(board)
        const ticket = findTicketByExternalId(db, boardTicket.id)

        expect(ticket).toMatchObject({
          boardAssignee: '@ramsay',
          stageId: firstStage.id,
        })
      })

      it('reports the ticket whose board fields it refreshed', async () => {
        const { board, boardTicket, tickets } = await adoptOnFirstStage()
        tickets[0] = { ...boardTicket, assignees: ['@ramsay'] }

        const { refreshedTickets } = await reconcileTestBoard(board)
        const refreshedExternalIds = refreshedTickets.map(({ externalId }) => externalId)

        expect(refreshedExternalIds).toEqual([boardTicket.id])
      })

      it('does nothing when the board did not change', async () => {
        const { board } = await adoptOnFirstStage()

        const result = await reconcileTestBoard(board)

        expect(result).toEqual({
          adoptedTickets: [],
          movedTickets: [],
          refreshedTickets: [],
          unmappedBoardTickets: [],
        })
      })

      it('leaves a ticket alone that the board moved to a column that is no stage', async () => {
        const { board, boardTicket, tickets } = await adoptOnFirstStage()
        tickets[0] = { ...boardTicket, status: 'Nowhere' }

        const { unmappedBoardTickets } = await reconcileTestBoard(board)

        expect(unmappedBoardTickets).toEqual([tickets[0]])
      })
    })
  })
})
