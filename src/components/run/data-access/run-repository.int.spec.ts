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
  findOpenRunsByTicketId,
  findRunById,
  stopRun,
} from './run-repository'

const firstStartedAt = 1000
const secondStartedAt = 2000
const thirdStartedAt = 3000
const fourthStartedAt = 4000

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

  it('starts a run that is then found by its id', () => {
    const payload = createTestRun({ definitionHash, ticketId: ticket.id })

    createRun(db, payload)
    const found = findRunById(db, payload.id)

    expect(found).toEqual(payload)
  })

  it('stops a run, recording when and why the session ended', () => {
    const payload = createTestRun({ definitionHash, ticketId: ticket.id })
    const update = { stoppedAt: now, stopReason: RunStopReason.EndTurn }

    createRun(db, payload)
    const stopped = stopRun(db, payload.id, update)

    expect(stopped).toEqual({ ...payload, ...update })
  })

  it('closes a run, recording the outcome the pipeline decided', () => {
    const payload = createTestRun({ definitionHash, ticketId: ticket.id })
    const update = { closedAt: now, error: null, outcome: RunOutcome.Advanced }

    createRun(db, payload)
    const closed = closeRun(db, payload.id, update)

    expect(closed).toEqual({ ...payload, ...update })
  })

  it('finds no run for an id that was never started', () => {
    const found = findRunById(db, 'missing')
    expect(found).toBeUndefined()
  })

  it('finds only the open run for a ticket, not the closed one', () => {
    const closedRun = createTestRun({ definitionHash, ticketId: ticket.id })
    const openRun = createTestRun({ definitionHash, ticketId: ticket.id })

    createRun(db, closedRun)
    createRun(db, openRun)
    closeRun(db, closedRun.id, { closedAt: now, error: null, outcome: RunOutcome.Advanced })
    const found = findOpenRunsByTicketId(db, ticket.id)

    expect(found).toEqual([openRun])
  })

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

  it('finds the last two failed runs of a ticket in a stage, newest first, past a run that did not fail', () => {
    const createRunInStage = (startedAt: number, outcome: RunOutcome, stageId = 'doing') =>
      createRun(
        db,
        createTestRun({ definitionHash, outcome, stageId, startedAt, ticketId: ticket.id })
      )

    createRunInStage(firstStartedAt, RunOutcome.Failed)
    const secondRun = createRunInStage(secondStartedAt, RunOutcome.Failed)
    createRunInStage(thirdStartedAt, RunOutcome.Halted)
    const fourthRun = createRunInStage(fourthStartedAt, RunOutcome.Failed)
    createRunInStage(fourthStartedAt, RunOutcome.Failed, 'review')

    const found = findLatestFailedRunPairByTicketIdAndStageId(db, ticket.id, 'doing')

    expect(found).toEqual([fourthRun, secondRun])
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
          startedAt: firstStartedAt,
          ticketId: ticket.id,
        })
      )

    const firstRun = createFailedRun()
    const secondRun = createFailedRun()

    const found = findLatestFailedRunPairByTicketIdAndStageId(db, ticket.id, 'doing')

    expect(found).toEqual([secondRun, firstRun])
  })
})
