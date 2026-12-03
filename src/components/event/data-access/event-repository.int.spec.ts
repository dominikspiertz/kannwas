import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { EventKind } from '../../../db'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { adoptDefinition } from '../../definition'
import { createTestDefinition } from '../../definition/data-access/definition.fixtures'
import { createRun } from '../../run'
import { createTestRun } from '../../run/data-access/run.fixtures'
import { createTicket } from '../../ticket'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import { createTestEvent } from './event.fixtures'
import { createEvent, findEventByRunIdAndKind, findEventsByRunId } from './event-repository'

describe('event-repository', () => {
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']
  let runId: string

  beforeEach(() => {
    ;({ db, tempDir } = createDb())

    const definitionPayload = createTestDefinition()
    adoptDefinition(db, definitionPayload)
    const ticket = createTicket(db, createTestTicket())
    const run = createRun(
      db,
      createTestRun({ definitionHash: definitionPayload.hash, ticketId: ticket.id })
    )

    runId = run.id
  })

  afterEach(async () => {
    await destroyDb({ db, tempDir })
  })

  describe('createEvent', () => {
    it('creates an event that is then found by its run', () => {
      const payload = createTestEvent({ runId })

      createEvent(db, payload)
      const found = findEventsByRunId(db, runId)

      expect(found).toEqual([payload])
    })
  })

  // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
  describe('findEventsByRunId', () => {
    it('orders events by sequence rather than insertion order', () => {
      const second = createTestEvent({ runId, seq: 2 })
      const first = createTestEvent({ runId, seq: 1 })

      createEvent(db, second)
      createEvent(db, first)
      const found = findEventsByRunId(db, runId)

      expect(found).toEqual([first, second])
    })

    it('finds no events for a run that never had one', () => {
      const found = findEventsByRunId(db, 'missing')
      expect(found).toEqual([])
    })
  })

  // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
  describe('findEventByRunIdAndKind', () => {
    it('finds an event of a run by its kind', () => {
      const payload = createTestEvent({ kind: EventKind.ToolDenied, runId })

      createEvent(db, payload)
      const found = findEventByRunIdAndKind(db, runId, EventKind.ToolDenied)

      expect(found).toEqual(payload)
    })

    it('finds no event of a kind the run never had', () => {
      createEvent(db, createTestEvent({ kind: EventKind.Message, runId }))
      const found = findEventByRunIdAndKind(db, runId, EventKind.ToolDenied)

      expect(found).toBeUndefined()
    })
  })
})
