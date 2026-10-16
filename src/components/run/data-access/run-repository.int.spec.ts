import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { RunOutcome, RunStopReason } from '../../../db/sqlite'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { putDefinitionIfAbsent } from '../../definition'
import { createTestDefinition } from '../../definition/data-access/definition.fixtures'
import { createTicket, type Ticket } from '../../ticket'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import { createTestRun } from './run.fixtures'
import { closeRun, findOpenRunsByTicketId, findRunById, startRun, stopRun } from './run-repository'

describe('run-repository', () => {
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']
  let ticket: Ticket
  let definitionHash: string

  beforeEach(() => {
    ;({ db, tempDir } = createDb())

    const definitionPayload = createTestDefinition()
    putDefinitionIfAbsent(db, definitionPayload)
    ticket = createTicket(db, createTestTicket())
    definitionHash = definitionPayload.hash
  })

  afterEach(async () => {
    await destroyDb({ db, tempDir })
  })

  it('starts a run that is then found by its id', () => {
    const payload = createTestRun({ definitionHash, ticketId: ticket.id })

    startRun(db, payload)
    const found = findRunById(db, payload.id)

    expect(found).toEqual(payload)
  })

  it('stops a run, recording when and why the session ended', () => {
    const payload = createTestRun({ definitionHash, ticketId: ticket.id })
    const update = { stoppedAt: 2000, stopReason: RunStopReason.EndTurn }

    startRun(db, payload)
    const stopped = stopRun(db, payload.id, update)

    expect(stopped).toEqual({ ...payload, ...update })
  })

  it('closes a run, recording the outcome the pipeline decided', () => {
    const payload = createTestRun({ definitionHash, ticketId: ticket.id })
    const update = { closedAt: 3000, error: null, outcome: RunOutcome.Advanced }

    startRun(db, payload)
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

    startRun(db, closedRun)
    startRun(db, openRun)
    closeRun(db, closedRun.id, { closedAt: 3000, error: null, outcome: RunOutcome.Advanced })
    const found = findOpenRunsByTicketId(db, ticket.id)

    expect(found).toEqual([openRun])
  })
})
