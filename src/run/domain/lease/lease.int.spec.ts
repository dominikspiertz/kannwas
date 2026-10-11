import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { putDefinitionIfAbsent } from '../../../definition'
import { createTestDefinition } from '../../../definition/data-access/definition.fixtures'
import { advanceClock, freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { createTicket } from '../../../ticket'
import { createTestTicket } from '../../../ticket/data-access/ticket.fixtures'
import { startRun } from '../../data-access'
import { createTestRun } from '../../data-access/run.fixtures'
import { acquireLease, refreshLease } from './lease'
import { LeaseHeldError } from './lease.errors'

describe('lease', () => {
  const ttl = 60_000
  const pid = 4242

  let now: number
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']
  let run: ReturnType<typeof startRun>

  const startRunForNewTicket = () => {
    const definitionPayload = createTestDefinition()
    putDefinitionIfAbsent(db, definitionPayload)
    const { id: ticketId } = createTicket(db, createTestTicket())

    return startRun(db, createTestRun({ definitionHash: definitionPayload.hash, ticketId }))
  }

  beforeEach(() => {
    now = freezeClock()
    ;({ db, tempDir } = createDb())
    run = startRunForNewTicket()
  })

  afterEach(async () => {
    restoreClock()
    await destroyDb({ db, tempDir })
  })

  describe('acquireLease', () => {
    it('stamps the lease to expire one ttl after now', () => {
      const { id: runId, ticketId } = run

      const lease = acquireLease(db, { now, pid, runId, ticketId, ttl })

      expect(lease).toEqual({
        acquiredAt: now,
        expiresAt: now + ttl,
        lastHeartbeat: now,
        pid,
        runId,
        ticketId,
      })
    })

    it('accepts a lease with no pid', () => {
      const { id: runId, ticketId } = run

      const lease = acquireLease(db, { now, pid: null, runId, ticketId, ttl })

      expect(lease.pid).toBeNull()
    })

    it('refuses a ticket that already holds a lease', () => {
      const { id: runId, ticketId } = run
      const { id: secondRunId } = startRunForNewTicket()
      acquireLease(db, { now, pid, runId, ticketId, ttl })

      const acquireAgain = () => acquireLease(db, { now, pid, runId: secondRunId, ticketId, ttl })

      expect(acquireAgain).toThrow(LeaseHeldError)
    })

    it('names the holding lease in the refusal', () => {
      const { id: runId, ticketId } = run
      const { id: secondRunId } = startRunForNewTicket()
      const held = acquireLease(db, { now, pid, runId, ticketId, ttl })

      const acquireAgain = () => acquireLease(db, { now, pid, runId: secondRunId, ticketId, ttl })

      expect(acquireAgain).toThrow(expect.objectContaining({ lease: held }))
    })

    it('still refuses when the holding lease has expired', () => {
      const { id: runId, ticketId } = run
      const { id: secondRunId } = startRunForNewTicket()
      acquireLease(db, { now, pid, runId, ticketId, ttl })
      const later = advanceClock(ttl * 2)

      const acquireAgain = () =>
        acquireLease(db, { now: later, pid, runId: secondRunId, ticketId, ttl })

      expect(acquireAgain).toThrow(LeaseHeldError)
    })
  })

  describe('refreshLease', () => {
    it('pushes the heartbeat and expiry forward from the new now', () => {
      const { id: runId, ticketId } = run
      const later = advanceClock(ttl / 2)

      acquireLease(db, { now, pid, runId, ticketId, ttl })
      const lease = refreshLease(db, { now: later, runId, ttl })

      expect(lease).toEqual({
        acquiredAt: now,
        expiresAt: later + ttl,
        lastHeartbeat: later,
        pid,
        runId,
        ticketId,
      })
    })

    it('returns nothing when the run holds no lease', () => {
      const { id: runId } = run

      const lease = refreshLease(db, { now, runId, ttl })

      expect(lease).toBeUndefined()
    })
  })
})
