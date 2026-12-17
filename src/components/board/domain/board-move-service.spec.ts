import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { TicketStatus } from '../../../db'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import { createTestBoardTicket } from './board.fixtures'
import { judgeBoardMove, summarizeBoardMoves } from './board-move-service'
import { BoardMoveState } from './board-move-service.types'
import { createTicketBoardPayload, fingerprintBoardTicket } from './board-ticket-service'

describe('board-move-service', () => {
  const first = { id: 'first', label: 'First' }
  const second = { id: 'second', label: 'Second' }
  const third = { id: 'third', label: 'Third' }
  const stages = [first, second, third]

  const seenBoardTicket = createTestBoardTicket({ id: 'TASK-1' })

  let now: number

  beforeEach(() => {
    now = freezeClock()
  })

  afterEach(() => {
    restoreClock()
  })

  describe('judgeBoardMove', () => {
    // A ticket Kannwas last saw on the board in `seenStage`, with the store in `ticketStage`.
    const createKnownTicket = (ticketStage: typeof first, seenStage: typeof first) =>
      createTestTicket({
        boardFingerprint: fingerprintBoardTicket({ ...seenBoardTicket, status: seenStage.label }),
        boardStageId: seenStage.id,
        stageId: ticketStage.id,
      })

    it.each([
      ['one stage forward', first, second],
      ['one stage back', second, first],
      ['several stages back', third, first],
      ['over a stage forward', first, third],
    ])('moves a ticket the board put %s', (_description, from, to) => {
      const ticket = createKnownTicket(from, from)
      const boardTicket = { ...seenBoardTicket, status: to.label }

      const judgeBoardMoveResult = judgeBoardMove({ boardTicket, now, stages, ticket })

      expect(judgeBoardMoveResult).toEqual({
        payload: {
          ...createTicketBoardPayload({ boardTicket, now, stageId: to.id }),
          failureCount: 0,
          reworkCount: 0,
          stageId: to.id,
          status: TicketStatus.None,
        },
        state: BoardMoveState.Move,
        ticket,
      })
    })

    it('refreshes only the board fields when the column stays', () => {
      const ticket = createKnownTicket(first, first)
      const boardTicket = { ...seenBoardTicket, assignees: ['@ramsay'], status: first.label }

      const judgeBoardMoveResult = judgeBoardMove({ boardTicket, now, stages, ticket })

      expect(judgeBoardMoveResult).toEqual({
        payload: createTicketBoardPayload({ boardTicket, now, stageId: first.id }),
        state: BoardMoveState.Refresh,
        ticket,
      })
    })

    it('refreshes only the board fields when the board catches up with the ticket', () => {
      const ticket = createKnownTicket(second, first)
      const boardTicket = { ...seenBoardTicket, status: second.label }

      const judgeBoardMoveResult = judgeBoardMove({ boardTicket, now, stages, ticket })

      expect(judgeBoardMoveResult).toEqual({
        payload: createTicketBoardPayload({ boardTicket, now, stageId: second.id }),
        state: BoardMoveState.Refresh,
        ticket,
      })
    })

    it('creates a ticket in the stage of the column for a board ticket it has not seen', () => {
      const boardTicket = { ...seenBoardTicket, status: second.label }

      const judgeBoardMoveResult = judgeBoardMove({ boardTicket, now, stages, ticket: undefined })

      expect(judgeBoardMoveResult).toMatchObject({
        payload: { externalId: boardTicket.id, stageId: second.id },
        state: BoardMoveState.Create,
      })
    })

    it('finds nothing to do when the board shows what Kannwas saw', () => {
      const ticket = createKnownTicket(first, first)
      const boardTicket = { ...seenBoardTicket, status: first.label }

      const judgeBoardMoveResult = judgeBoardMove({ boardTicket, now, stages, ticket })

      expect(judgeBoardMoveResult).toEqual({ state: BoardMoveState.Unchanged })
    })

    it('leaves a column that is no stage alone', () => {
      const ticket = createKnownTicket(first, first)
      const boardTicket = { ...seenBoardTicket, status: 'Nowhere' }

      const judgeBoardMoveResult = judgeBoardMove({ boardTicket, now, stages, ticket })

      expect(judgeBoardMoveResult).toEqual({ boardTicket, state: BoardMoveState.Unmapped })
    })

    it('leaves a new board ticket alone when its column is no stage', () => {
      const boardTicket = { ...seenBoardTicket, status: 'Nowhere' }

      const judgeBoardMoveResult = judgeBoardMove({ boardTicket, now, stages, ticket: undefined })

      expect(judgeBoardMoveResult).toEqual({ boardTicket, state: BoardMoveState.Unmapped })
    })
  })

  describe('summarizeBoardMoves', () => {
    const adoptedTicket = createTestTicket()
    const movedTicket = createTestTicket()
    const refreshedTicket = createTestTicket()
    const unmappedBoardTicket = createTestBoardTicket({ status: 'Nowhere' })

    it('sorts the tickets written and the board tickets left alone by what happened', () => {
      const summary = summarizeBoardMoves([
        { state: BoardMoveState.Create, ticket: adoptedTicket },
        { state: BoardMoveState.Move, ticket: movedTicket },
        { state: BoardMoveState.Refresh, ticket: refreshedTicket },
        { state: BoardMoveState.Unchanged },
        { boardTicket: unmappedBoardTicket, state: BoardMoveState.Unmapped },
      ])

      expect(summary).toEqual({
        adoptedTickets: [adoptedTicket],
        movedTickets: [movedTicket],
        refreshedTickets: [refreshedTicket],
        unmappedBoardTickets: [unmappedBoardTicket],
      })
    })

    it('reports nothing for a board without tickets', () => {
      const summary = summarizeBoardMoves([])

      expect(summary).toEqual({
        adoptedTickets: [],
        movedTickets: [],
        refreshedTickets: [],
        unmappedBoardTickets: [],
      })
    })
  })
})
