import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { RunOutcome, RunStopReason } from '../../../db/sqlite'
import { createId } from '../../../shared/utils'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { adoptDefinition } from '../../definition'
import { createTestDefinition } from '../../definition/data-access/definition.fixtures'
import { createTicket, type Ticket } from '../../ticket'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import { createTestRun } from './run.fixtures'
import {
  closeRun,
  countRunsByTicketIdAndStageId,
  createRun,
  findLatestFailedRunPairByTicketIdAndStageId,
  findLatestRunByTicketId,
  findLatestRuns,
  findOpenRunsByTicketId,
  findRunById,
  findRuns,
  stopRun,
} from './run-repository'

const firstOffsetMs = 1000
const secondOffsetMs = 2000
const thirdOffsetMs = 3000
const fourthOffsetMs = 4000
const manyRows = 10

describe('run-repository', () => {
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']
  let ticket: Ticket
  let definitionHash: string
  let now: number

  beforeEach(() => {
    ;({ db, tempDir } = createDb())
    now = freezeClock()

    const definitionPayload = createTestDefinition()
    adoptDefinition(db, definitionPayload)
    ticket = createTicket(db, createTestTicket())
    definitionHash = definitionPayload.hash
  })

  afterEach(async () => {
    restoreClock()
    await destroyDb({ db, tempDir })
  })

  describe('createRun', () => {
    it('starts a run that is then found by its id', () => {
      const payload = createTestRun({ definitionHash, ticketId: ticket.id })

      createRun(db, payload)
      const runById = findRunById(db, payload.id)

      expect(runById).toEqual(payload)
    })
  })

  describe('stopRun', () => {
    it('stops a run, recording when and why the session ended', () => {
      const payload = createTestRun({ definitionHash, ticketId: ticket.id })
      const update = { stoppedAt: now, stopReason: RunStopReason.EndTurn }

      createRun(db, payload)
      const stopped = stopRun(db, payload.id, update)

      expect(stopped).toEqual({ ...payload, ...update })
    })
  })

  describe('closeRun', () => {
    it('closes a run, recording the outcome the pipeline decided', () => {
      const payload = createTestRun({ definitionHash, ticketId: ticket.id })
      const update = { closedAt: now, error: null, outcome: RunOutcome.Advanced }

      createRun(db, payload)
      const closed = closeRun(db, payload.id, update)

      expect(closed).toEqual({ ...payload, ...update })
    })
  })

  describe('findRunById', () => {
    it('finds no run for an id that was never started', () => {
      const runById = findRunById(db, 'missing')
      expect(runById).toBeUndefined()
    })
  })

  // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
  describe('findOpenRunsByTicketId', () => {
    it('finds only the open run for a ticket, not the closed one', () => {
      const closedRun = createTestRun({ definitionHash, ticketId: ticket.id })
      const openRun = createTestRun({ definitionHash, ticketId: ticket.id })

      createRun(db, closedRun)
      createRun(db, openRun)
      closeRun(db, closedRun.id, { closedAt: now, error: null, outcome: RunOutcome.Advanced })
      const openRunsByTicketId = findOpenRunsByTicketId(db, ticket.id)

      expect(openRunsByTicketId).toEqual([openRun])
    })
  })

  // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
  describe('countRunsByTicketIdAndStageId', () => {
    it('counts only the runs of the ticket in the stage', () => {
      const stageId = 'doing'

      createRun(db, createTestRun({ definitionHash, stageId, ticketId: ticket.id }))
      createRun(db, createTestRun({ definitionHash, stageId, ticketId: ticket.id }))
      createRun(db, createTestRun({ definitionHash, stageId: 'review', ticketId: ticket.id }))
      const counted = countRunsByTicketIdAndStageId(db, ticket.id, stageId)

      expect(counted).toEqual({ runCount: 2 })
    })

    it('counts no run for a ticket that never ran', () => {
      const counted = countRunsByTicketIdAndStageId(db, ticket.id, 'doing')
      expect(counted).toEqual({ runCount: 0 })
    })
  })

  // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
  describe('findLatestFailedRunPairByTicketIdAndStageId', () => {
    it('finds the last two failed runs of a ticket in a stage, newest first, past a run that did not fail', () => {
      const createRunInStage = (startedAt: number, outcome: RunOutcome, stageId = 'doing') =>
        createRun(
          db,
          createTestRun({ definitionHash, outcome, stageId, startedAt, ticketId: ticket.id })
        )

      createRunInStage(now + firstOffsetMs, RunOutcome.Failed)
      const secondRun = createRunInStage(now + secondOffsetMs, RunOutcome.Failed)
      createRunInStage(now + thirdOffsetMs, RunOutcome.Halted)
      const fourthRun = createRunInStage(now + fourthOffsetMs, RunOutcome.Failed)
      createRunInStage(now + fourthOffsetMs, RunOutcome.Failed, 'review')

      const latestFailedRunPair = findLatestFailedRunPairByTicketIdAndStageId(
        db,
        ticket.id,
        'doing'
      )

      expect(latestFailedRunPair).toEqual([fourthRun, secondRun])
    })

    it('orders failed runs that started in the same millisecond by their ids', () => {
      const createFailedRun = () =>
        createRun(
          db,
          createTestRun({
            definitionHash,
            id: createId(),
            outcome: RunOutcome.Failed,
            stageId: 'doing',
            startedAt: now + firstOffsetMs,
            ticketId: ticket.id,
          })
        )

      const firstRun = createFailedRun()
      const secondRun = createFailedRun()

      const latestFailedRunPair = findLatestFailedRunPairByTicketIdAndStageId(
        db,
        ticket.id,
        'doing'
      )

      expect(latestFailedRunPair).toEqual([secondRun, firstRun])
    })
  })

  // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
  describe('findLatestRunByTicketId', () => {
    it('takes the run with the greater id when two started in the same millisecond', () => {
      const createRunAtOnce = () =>
        createRun(
          db,
          createTestRun({
            definitionHash,
            id: createId(),
            startedAt: now + firstOffsetMs,
            ticketId: ticket.id,
          })
        )

      createRunAtOnce()
      const secondRun = createRunAtOnce()

      const latestRunByTicketId = findLatestRunByTicketId(db, ticket.id)

      expect(latestRunByTicketId).toEqual(secondRun)
    })

    it('finds the newest run of a ticket across its stages', () => {
      const createRunAt = (startedAt: number, stageId: string) =>
        createRun(db, createTestRun({ definitionHash, stageId, startedAt, ticketId: ticket.id }))

      createRunAt(now + firstOffsetMs, 'doing')
      createRunAt(now + secondOffsetMs, 'doing')
      const thirdRun = createRunAt(now + thirdOffsetMs, 'review')

      const latestRunByTicketId = findLatestRunByTicketId(db, ticket.id)

      expect(latestRunByTicketId).toEqual(thirdRun)
    })

    it('finds no run of another ticket', () => {
      const otherTicket = createTicket(db, createTestTicket())
      createRun(db, createTestRun({ definitionHash, ticketId: otherTicket.id }))

      const latestRunByTicketId = findLatestRunByTicketId(db, ticket.id)

      expect(latestRunByTicketId).toBeUndefined()
    })
  })

  describe('findRuns', () => {
    it('finds every run for no filter, oldest first', () => {
      const oldestFirstRuns = [secondOffsetMs, firstOffsetMs].map(offsetMs =>
        createTestRun({ definitionHash, startedAt: now - offsetMs, ticketId: ticket.id })
      )

      for (const run of oldestFirstRuns.toReversed()) {
        createRun(db, run)
      }

      const allRuns = findRuns(db, {})
      const allRunIds = allRuns.map(({ id }) => id)

      expect(allRunIds).toEqual(oldestFirstRuns.map(({ id }) => id))
    })

    it('finds only the runs of the ticket', () => {
      const otherTicket = createTicket(db, createTestTicket())
      const run = createTestRun({ definitionHash, ticketId: ticket.id })
      createRun(db, run)
      createRun(db, createTestRun({ definitionHash, ticketId: otherTicket.id }))

      const runsOfTicket = findRuns(db, { ticketId: ticket.id })
      const runIdsOfTicket = runsOfTicket.map(({ id }) => id)

      expect(runIdsOfTicket).toEqual([run.id])
    })

    it('finds only the runs of the stage and the agent', () => {
      const run = createTestRun({
        agent: 'coder',
        definitionHash,
        stageId: 'doing',
        ticketId: ticket.id,
      })

      createRun(db, run)

      createRun(
        db,
        createTestRun({ agent: 'coder', definitionHash, stageId: 'test', ticketId: ticket.id })
      )

      createRun(
        db,
        createTestRun({ agent: 'tester', definitionHash, stageId: 'doing', ticketId: ticket.id })
      )

      const runs = findRuns(db, { agent: 'coder', stageId: 'doing' })
      const runIds = runs.map(({ id }) => id)

      expect(runIds).toEqual([run.id])
    })

    it('finds only the runs that started at or after the time', () => {
      const run = createTestRun({
        definitionHash,
        startedAt: now - firstOffsetMs,
        ticketId: ticket.id,
      })

      createRun(db, run)

      createRun(
        db,
        createTestRun({ definitionHash, startedAt: now - thirdOffsetMs, ticketId: ticket.id })
      )

      const runsStartedFrom = findRuns(db, { startedFrom: now - secondOffsetMs })
      const runIdsStartedFrom = runsStartedFrom.map(({ id }) => id)

      expect(runIdsStartedFrom).toEqual([run.id])
    })

    it('finds only the runs of the definition', () => {
      const otherDefinition = createTestDefinition()
      adoptDefinition(db, otherDefinition)
      const run = createTestRun({ definitionHash: otherDefinition.hash, ticketId: ticket.id })
      createRun(db, run)
      createRun(db, createTestRun({ definitionHash, ticketId: ticket.id }))

      const runsOfDefinition = findRuns(db, { definitionHash: otherDefinition.hash })
      const runIdsOfDefinition = runsOfDefinition.map(({ id }) => id)

      expect(runIdsOfDefinition).toEqual([run.id])
    })

    it('finds only the runs with the outcome', () => {
      const run = createTestRun({
        definitionHash,
        outcome: RunOutcome.Reworked,
        ticketId: ticket.id,
      })

      createRun(db, run)

      createRun(
        db,
        createTestRun({ definitionHash, outcome: RunOutcome.Failed, ticketId: ticket.id })
      )

      const reworkedRuns = findRuns(db, { outcome: RunOutcome.Reworked })
      const reworkedRunIds = reworkedRuns.map(({ id }) => id)

      expect(reworkedRunIds).toEqual([run.id])
    })
  })

  describe('findLatestRuns', () => {
    it('finds the newest runs first', () => {
      const newestFirstRuns = [firstOffsetMs, secondOffsetMs].map(offsetMs =>
        createTestRun({ definitionHash, startedAt: now - offsetMs, ticketId: ticket.id })
      )

      for (const run of newestFirstRuns.toReversed()) {
        createRun(db, run)
      }

      const latestRuns = findLatestRuns(db, {}, manyRows)
      const latestRunIds = latestRuns.map(({ id }) => id)

      expect(latestRunIds).toEqual(newestFirstRuns.map(({ id }) => id))
    })

    it('names the ticket as the board names it', () => {
      createRun(db, createTestRun({ definitionHash, ticketId: ticket.id }))

      const [listing] = findLatestRuns(db, {}, 1)

      expect(listing).toMatchObject({ ticketExternalId: ticket.externalId })
    })

    it('finds at most the limit', () => {
      createRun(db, createTestRun({ definitionHash, ticketId: ticket.id }))
      createRun(db, createTestRun({ definitionHash, ticketId: ticket.id }))

      const latestRuns = findLatestRuns(db, {}, 1)
      const latestRunCount = latestRuns.length

      expect(latestRunCount).toBe(1)
    })

    it('finds only the runs with the outcome', () => {
      const run = createTestRun({
        definitionHash,
        outcome: RunOutcome.Reworked,
        ticketId: ticket.id,
      })

      createRun(db, run)

      createRun(
        db,
        createTestRun({ definitionHash, outcome: RunOutcome.Failed, ticketId: ticket.id })
      )

      const latestReworkedRuns = findLatestRuns(db, { outcome: RunOutcome.Reworked }, manyRows)
      const latestReworkedRunIds = latestReworkedRuns.map(({ id }) => id)

      expect(latestReworkedRunIds).toEqual([run.id])
    })

    it('finds only the runs of the stage, the agent and the definition together', () => {
      const run = createTestRun({
        agent: 'coder',
        definitionHash,
        stageId: 'doing',
        ticketId: ticket.id,
      })

      createRun(db, run)

      createRun(
        db,
        createTestRun({ agent: 'tester', definitionHash, stageId: 'doing', ticketId: ticket.id })
      )

      createRun(
        db,
        createTestRun({ agent: 'coder', definitionHash, stageId: 'test', ticketId: ticket.id })
      )

      const latestRuns = findLatestRuns(
        db,
        { agent: 'coder', definitionHash, stageId: 'doing' },
        manyRows
      )

      const latestRunIds = latestRuns.map(({ id }) => id)

      expect(latestRunIds).toEqual([run.id])
    })

    it('finds the runs of a ticket only, newest first', () => {
      const otherTicket = createTicket(db, createTestTicket())
      const newerRun = createTestRun({ definitionHash, startedAt: now, ticketId: ticket.id })
      const olderRun = createTestRun({
        definitionHash,
        startedAt: now - firstOffsetMs,
        ticketId: ticket.id,
      })

      createRun(db, olderRun)
      createRun(db, newerRun)
      createRun(db, createTestRun({ definitionHash, ticketId: otherTicket.id }))

      const latestRunsOfTicket = findLatestRuns(db, { ticketId: ticket.id }, manyRows)
      const latestRunIdsOfTicket = latestRunsOfTicket.map(({ id }) => id)

      expect(latestRunIdsOfTicket).toEqual([newerRun.id, olderRun.id])
    })
  })
})
