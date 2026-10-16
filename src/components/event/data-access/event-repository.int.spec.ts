import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { putDefinitionIfAbsent } from '../../definition'
import { createTestDefinition } from '../../definition/data-access/definition.fixtures'
import { startRun } from '../../run'
import { createTestRun } from '../../run/data-access/run.fixtures'
import { createTicket } from '../../ticket'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import { createTestEvent } from './event.fixtures'
import { appendEvent, findEventsByRunId } from './event-repository'

describe('event-repository', () => {
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']
  let runId: string

  beforeEach(() => {
    ;({ db, tempDir } = createDb())

    const definitionPayload = createTestDefinition()
    putDefinitionIfAbsent(db, definitionPayload)
    const ticket = createTicket(db, createTestTicket())
    const run = startRun(
      db,
      createTestRun({ definitionHash: definitionPayload.hash, ticketId: ticket.id })
    )

    runId = run.id
  })

  afterEach(async () => {
    await destroyDb({ db, tempDir })
  })

  it('appends an event that is then found by its run', () => {
    const payload = createTestEvent({ runId })

    appendEvent(db, payload)
    const found = findEventsByRunId(db, runId)

    expect(found).toEqual([payload])
  })

  it('orders events by sequence rather than insertion order', () => {
    const second = createTestEvent({ runId, seq: 2 })
    const first = createTestEvent({ runId, seq: 1 })

    appendEvent(db, second)
    appendEvent(db, first)
    const found = findEventsByRunId(db, runId)

    expect(found).toEqual([first, second])
  })

  it('finds no events for a run that never had one', () => {
    const found = findEventsByRunId(db, 'missing')
    expect(found).toEqual([])
  })
})
