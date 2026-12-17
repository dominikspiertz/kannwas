import { describe, expect, it, spyOn } from 'bun:test'
import { RunOutcome, TicketStatus } from '../../../db'
import { fingerprintBoardTicket } from '../../board'
import { createTestBoard, createTestBoardTicket } from '../../board/domain/board.fixtures'
import { createTestRun } from '../../run/data-access/run.fixtures'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import { routeTicketOnBoard } from './route-ticket-on-board-use-case'
import type { RouteTicketOnBoardInput } from './route-ticket-on-board-use-case.types'

const projectDir = '/project'

describe('route-ticket-on-board-use-case', () => {
  describe('routeTicketOnBoard', () => {
    const agentName = 'GLaDOS'

    const boardTicket = createTestBoardTicket({ id: 'TASK-7', status: 'Doing' })

    const createInput = (
      overrides: Partial<RouteTicketOnBoardInput['judgment']> = {},
      ticketOnBoard = boardTicket
    ) => ({
      agentName,
      board: createTestBoard({ tickets: [ticketOnBoard] }),
      judgment: {
        outcome: RunOutcome.Advanced,
        reason: 'Done.',
        reworkCount: 0,
        stage: { id: 'test', label: 'Test' },
        ticketStatus: TicketStatus.None,
        ...overrides,
      },
      projectDir,
      run: createTestRun({ stageId: 'doing' }),
      ticket: createTestTicket({
        boardFingerprint: fingerprintBoardTicket(boardTicket),
        externalId: 'TASK-7',
      }),
    })

    it('moves the ticket to the column of the stage it was routed to', async () => {
      const input = createInput()
      const updateTicket = spyOn(input.board, 'updateTicket')

      await routeTicketOnBoard(input)

      expect(updateTicket).toHaveBeenCalledWith(
        projectDir,
        expect.objectContaining({ id: 'TASK-7', status: 'Test' })
      )
    })

    it('moves a ticket whose criterion was ticked meanwhile', async () => {
      const acceptanceCriteria = { checkedCount: 1, totalCount: 2 }
      const input = createInput({}, { ...boardTicket, acceptanceCriteria })
      const updateTicket = spyOn(input.board, 'updateTicket')

      await routeTicketOnBoard(input)

      expect(updateTicket).toHaveBeenCalledWith(
        projectDir,
        expect.objectContaining({ status: 'Test' })
      )
    })

    it.each([
      ['column', { status: 'To Do' }],
      ['assignees', { assignees: ['@ramsay'] }],
    ])('does not move a ticket whose %s changed meanwhile', async (_description, change) => {
      const input = createInput({}, { ...boardTicket, ...change })
      const updateTicket = spyOn(input.board, 'updateTicket')

      await routeTicketOnBoard(input)

      expect(updateTicket).toHaveBeenCalledWith(
        projectDir,
        expect.objectContaining({ status: undefined })
      )
    })

    it('says in the comment that the ticket was not moved', async () => {
      const input = createInput({}, { ...boardTicket, status: 'To Do' })
      const updateTicket = spyOn(input.board, 'updateTicket')

      await routeTicketOnBoard(input)

      expect(updateTicket).toHaveBeenCalledWith(
        projectDir,
        expect.objectContaining({ comment: expect.stringContaining('was not moved') })
      )
    })

    it('answers that the ticket was routed when the ticket is untouched', async () => {
      const isRouted = await routeTicketOnBoard(createInput())
      expect(isRouted).toBe(true)
    })

    it('answers that the ticket was not routed when its column changed', async () => {
      const isRouted = await routeTicketOnBoard(
        createInput({}, { ...boardTicket, status: 'To Do' })
      )

      expect(isRouted).toBe(false)
    })

    it('says in the comment that the ticket stays when the move was skipped', async () => {
      const input = createInput({}, { ...boardTicket, status: 'To Do' })
      const updateTicket = spyOn(input.board, 'updateTicket')

      await routeTicketOnBoard(input)

      expect(updateTicket).toHaveBeenCalledWith(
        projectDir,
        expect.objectContaining({ comment: expect.stringContaining('stays') })
      )
    })

    it('answers that the ticket was routed when it stays and a person changed the ticket', async () => {
      const input = createInput({ stage: undefined }, { ...boardTicket, status: 'To Do' })

      const isRouted = await routeTicketOnBoard(input)

      expect(isRouted).toBe(true)
    })

    it('leaves the column alone when the ticket stays', async () => {
      const input = createInput({ stage: undefined })
      const updateTicket = spyOn(input.board, 'updateTicket')

      await routeTicketOnBoard(input)

      expect(updateTicket).toHaveBeenCalledWith(
        projectDir,
        expect.objectContaining({ status: undefined })
      )
    })

    it('leaves a comment on the ticket', async () => {
      const input = createInput()
      const updateTicket = spyOn(input.board, 'updateTicket')

      await routeTicketOnBoard(input)

      expect(updateTicket).toHaveBeenCalledWith(
        projectDir,
        expect.objectContaining({ comment: expect.stringContaining('Done.') })
      )
    })

    it('signs the comment with the name of the agent', async () => {
      const input = createInput()
      const updateTicket = spyOn(input.board, 'updateTicket')

      await routeTicketOnBoard(input)

      expect(updateTicket).toHaveBeenCalledWith(
        projectDir,
        expect.objectContaining({ author: agentName })
      )
    })

    it('signs the comment as kannwas when the agent has no name', async () => {
      const input = { ...createInput(), agentName: undefined }
      const updateTicket = spyOn(input.board, 'updateTicket')

      await routeTicketOnBoard(input)

      expect(updateTicket).toHaveBeenCalledWith(
        projectDir,
        expect.objectContaining({ author: 'kannwas' })
      )
    })

    it('throws when the board cannot be written', async () => {
      const input = createInput()
      const failure = new Error('board down')
      spyOn(input.board, 'updateTicket').mockRejectedValueOnce(failure)

      const routeOnBrokenBoard = routeTicketOnBoard(input)

      await expect(routeOnBrokenBoard).rejects.toThrow(failure)
    })
  })
})
