import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import * as Canonicalize from 'canonicalize'
import { TicketStatus } from '../../../db'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTestBoardTicket } from './board.fixtures'
import { createTicketPayload, fingerprintBoardTicket } from './board-ticket-service'

describe('board-ticket-service', () => {
  describe('fingerprintBoardTicket', () => {
    it('gives the same value for the same board ticket', () => {
      const boardTicket = createTestBoardTicket()
      const copyFingerprint = fingerprintBoardTicket({ ...boardTicket })
      const fingerprint = fingerprintBoardTicket(boardTicket)

      expect(copyFingerprint).toBe(fingerprint)
    })

    it('gives another value when the column changes', () => {
      const boardTicket = createTestBoardTicket({ status: 'To Do' })
      const moved = { ...boardTicket, status: 'Done' }

      const movedFingerprint = fingerprintBoardTicket(moved)
      const fingerprint = fingerprintBoardTicket(boardTicket)

      expect(movedFingerprint).not.toBe(fingerprint)
    })

    it('throws when the board ticket canonicalizes to nothing', () => {
      spyOn(Canonicalize, 'default').mockReturnValueOnce(undefined)

      const fingerprintNothing = () => fingerprintBoardTicket(createTestBoardTicket())

      expect(fingerprintNothing).toThrow('A board ticket must canonicalize to a string.')
    })
  })

  describe('createTicketPayload', () => {
    let now: number

    beforeEach(() => {
      now = freezeClock()
    })

    afterEach(() => {
      restoreClock()
    })

    it('links the ticket to the board ticket and places it in the stage', () => {
      const boardTicket = createTestBoardTicket({ id: 'TASK-7' })

      const payload = createTicketPayload({ boardTicket, now, stageId: 'to-do' })

      expect(payload).toMatchObject({
        boardStageId: 'to-do',
        externalId: 'TASK-7',
        stageId: 'to-do',
      })
    })

    it('starts a human-owned ticket with no hold and no rework', () => {
      const payload = createTicketPayload({
        boardTicket: createTestBoardTicket(),
        now,
        stageId: 'to-do',
      })

      expect(payload).toMatchObject({
        assignee: 'human',
        reworkCount: 0,
        status: TicketStatus.None,
      })
    })

    it('takes the first assignee the board shows', () => {
      const boardTicket = createTestBoardTicket({ assignees: ['@ramsay', '@stark'] })

      const payload = createTicketPayload({ boardTicket, now, stageId: 'to-do' })

      expect(payload.boardAssignee).toBe('@ramsay')
    })

    it('takes no assignee as an empty string', () => {
      const payload = createTicketPayload({
        boardTicket: createTestBoardTicket({ assignees: [] }),
        now,
        stageId: 'to-do',
      })

      expect(payload.boardAssignee).toBe('')
    })

    it('stamps the time it saw the board ticket', () => {
      const payload = createTicketPayload({
        boardTicket: createTestBoardTicket(),
        now,
        stageId: 'to-do',
      })

      expect(payload).toMatchObject({ boardSeenAt: now, createdAt: now, updatedAt: now })
    })
  })
})
