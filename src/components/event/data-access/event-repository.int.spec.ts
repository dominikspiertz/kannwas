import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { EventKind } from '../../../db'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { adoptDefinition } from '../../definition'
import { createTestDefinition } from '../../definition/data-access/definition.fixtures'
import { createRun } from '../../run'
import { createTestRun } from '../../run/data-access/run.fixtures'
import type { Ticket } from '../../ticket'
import { createTicket } from '../../ticket'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import { createTestEvent } from './event.fixtures'
import {
  createEvent,
  findEventByRunIdAndKind,
  findEventsByRunId,
  findLatestEvents,
  removeEventsOfClosedRuns,
} from './event-repository'

describe('event-repository', () => {
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']
  let runId: string
  let ticket: Ticket
  let definitionHash: string

  const firstOffset = 1000
  const secondOffset = 2000
  const thirdOffset = 3000
  const manyRows = 10

  beforeEach(() => {
    ;({ db, tempDir } = createDb())

    const definitionPayload = createTestDefinition()
    adoptDefinition(db, definitionPayload)
    ticket = createTicket(db, createTestTicket())
    definitionHash = definitionPayload.hash
    const run = createRun(db, createTestRun({ definitionHash, ticketId: ticket.id }))

    runId = run.id
  })

  afterEach(async () => {
    await destroyDb({ db, tempDir })
  })

  describe('createEvent', () => {
    it('creates an event that is then found by its run', () => {
      const payload = createTestEvent({ runId })

      createEvent(db, payload)
      const eventsByRunId = findEventsByRunId(db, runId)

      expect(eventsByRunId).toEqual([payload])
    })
  })

  // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
  describe('findEventsByRunId', () => {
    it('orders events by sequence rather than insertion order', () => {
      const second = createTestEvent({ runId, seq: 2 })
      const first = createTestEvent({ runId, seq: 1 })

      createEvent(db, second)
      createEvent(db, first)
      const eventsByRunId = findEventsByRunId(db, runId)

      expect(eventsByRunId).toEqual([first, second])
    })

    it('finds no events for a run that never had one', () => {
      const eventsByRunId = findEventsByRunId(db, 'missing')
      expect(eventsByRunId).toEqual([])
    })
  })

  // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
  describe('findEventByRunIdAndKind', () => {
    it('finds an event of a run by its kind', () => {
      const payload = createTestEvent({ kind: EventKind.ToolDenied, runId })

      createEvent(db, payload)
      const eventByRunIdAndKind = findEventByRunIdAndKind(db, runId, EventKind.ToolDenied)

      expect(eventByRunIdAndKind).toEqual(payload)
    })

    it('finds no event of a kind the run never had', () => {
      createEvent(db, createTestEvent({ kind: EventKind.Message, runId }))
      const eventByRunIdAndKind = findEventByRunIdAndKind(db, runId, EventKind.ToolDenied)

      expect(eventByRunIdAndKind).toBeUndefined()
    })
  })

  describe('findLatestEvents', () => {
    it('finds the newest events first, with the stage, agent and ticket of their run', () => {
      createEvent(db, createTestEvent({ at: firstOffset, runId }))
      createEvent(db, createTestEvent({ at: secondOffset, runId }))

      const latestEvents = findLatestEvents(db, {}, manyRows)
      const times = latestEvents.map(({ at }) => at)

      expect(times).toEqual([secondOffset, firstOffset])
    })

    it('names the ticket as the board names it', () => {
      createEvent(db, createTestEvent({ runId }))

      const [listing] = findLatestEvents(db, {}, 1)

      expect(listing).toMatchObject({ runId, ticketExternalId: ticket.externalId })
    })

    it('finds only the events of the ticket', () => {
      const otherTicket = createTicket(db, createTestTicket())
      const otherRun = createRun(db, createTestRun({ definitionHash, ticketId: otherTicket.id }))
      createEvent(db, createTestEvent({ runId }))
      createEvent(db, createTestEvent({ runId: otherRun.id }))

      const latestEventsOfTicket = findLatestEvents(db, { ticketId: otherTicket.id }, manyRows)
      const runIds = latestEventsOfTicket.map(({ runId: eventRunId }) => eventRunId)

      expect(runIds).toEqual([otherRun.id])
    })

    it('finds only the events of the run', () => {
      const otherRun = createRun(db, createTestRun({ definitionHash, ticketId: ticket.id }))
      createEvent(db, createTestEvent({ runId }))
      createEvent(db, createTestEvent({ runId: otherRun.id }))

      const latestEventsOfRun = findLatestEvents(db, { runId }, manyRows)
      const runIds = latestEventsOfRun.map(({ runId: eventRunId }) => eventRunId)

      expect(runIds).toEqual([runId])
    })

    it('finds only the events of the kind', () => {
      createEvent(db, createTestEvent({ kind: EventKind.ToolCall, runId }))
      createEvent(db, createTestEvent({ kind: EventKind.ToolDenied, runId }))

      const latestEvents = findLatestEvents(db, { kinds: [EventKind.ToolDenied] }, manyRows)
      const kinds = latestEvents.map(({ kind }) => kind)

      expect(kinds).toEqual([EventKind.ToolDenied])
    })

    it('finds only the events at or after the time', () => {
      createEvent(db, createTestEvent({ at: firstOffset, runId }))
      createEvent(db, createTestEvent({ at: thirdOffset, runId }))

      const latestEventsHappenedFrom = findLatestEvents(
        db,
        { happenedFrom: secondOffset },
        manyRows
      )

      const times = latestEventsHappenedFrom.map(({ at }) => at)

      expect(times).toEqual([thirdOffset])
    })

    it('finds at most the limit', () => {
      createEvent(db, createTestEvent({ at: firstOffset, runId }))
      createEvent(db, createTestEvent({ at: secondOffset, runId }))

      const latestEvents = findLatestEvents(db, {}, 1)
      const times = latestEvents.map(({ at }) => at)

      expect(times).toEqual([secondOffset])
    })

    it('finds only the events that match the ticket, the kind and the time together', () => {
      createEvent(db, createTestEvent({ at: firstOffset, kind: EventKind.ToolCall, runId }))
      createEvent(db, createTestEvent({ at: thirdOffset, kind: EventKind.ToolCall, runId }))
      createEvent(db, createTestEvent({ at: thirdOffset, kind: EventKind.ToolDenied, runId }))

      const latestEvents = findLatestEvents(
        db,
        { happenedFrom: secondOffset, kinds: [EventKind.ToolCall], ticketId: ticket.id },
        manyRows
      )

      const times = latestEvents.map(({ at }) => at)

      expect(times).toEqual([thirdOffset])
    })

    it('finds events of several kinds when it is given several', () => {
      createEvent(db, createTestEvent({ kind: EventKind.ToolCall, runId }))
      createEvent(db, createTestEvent({ kind: EventKind.Report, runId }))
      createEvent(db, createTestEvent({ kind: EventKind.Message, runId }))

      const latestEventsOfKinds = findLatestEvents(
        db,
        { kinds: [EventKind.ToolCall, EventKind.Report] },
        manyRows
      )

      const kinds = latestEventsOfKinds.map(({ kind }) => kind).toSorted()

      expect(kinds).toEqual([EventKind.Report, EventKind.ToolCall])
    })

    it('finds the events of the runs under the definition', () => {
      createEvent(db, createTestEvent({ runId }))

      const latestEventsOfDefinition = findLatestEvents(db, { definitionHash }, manyRows)
      const runIds = latestEventsOfDefinition.map(({ runId: eventRunId }) => eventRunId)

      expect(runIds).toEqual([runId])
    })
  })

  describe('removeEventsOfClosedRuns', () => {
    it('removes only the events before the time', () => {
      const closedRun = createRun(
        db,
        createTestRun({ closedAt: thirdOffset, definitionHash, ticketId: ticket.id })
      )
      createEvent(db, createTestEvent({ at: firstOffset, runId: closedRun.id }))
      const newerEvent = createEvent(db, createTestEvent({ at: secondOffset, runId: closedRun.id }))

      removeEventsOfClosedRuns(db, secondOffset)
      const eventsByRunId = findEventsByRunId(db, closedRun.id)

      expect(eventsByRunId).toEqual([newerEvent])
    })

    it('keeps the events of a run that is still open', () => {
      const oldEvent = createEvent(db, createTestEvent({ at: firstOffset, runId }))

      removeEventsOfClosedRuns(db, secondOffset)
      const eventsByRunId = findEventsByRunId(db, runId)

      expect(eventsByRunId).toEqual([oldEvent])
    })
  })
})
