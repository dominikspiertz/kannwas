import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { adoptDefinition } from '../../definition'
import { createTestDefinition } from '../../definition/data-access/definition.fixtures'
import { createTicket } from '../../ticket'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import { createTestLease } from './lease.fixtures'
import {
  claimLease,
  findExpiredLeases,
  findLeaseByTicketId,
  findLeases,
  releaseLease,
  removeExpiredLeases,
  renewLease,
} from './lease-repository'
import { createTestRun } from './run.fixtures'
import { createRun } from './run-repository'

describe('lease-repository', () => {
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']
  let run: ReturnType<typeof createRun>
  let now: number

  const msLeaseTtl = 5000

  beforeEach(() => {
    ;({ db, tempDir } = createDb())
    now = freezeClock()

    const definitionPayload = createTestDefinition()
    adoptDefinition(db, definitionPayload)
    const ticket = createTicket(db, createTestTicket())
    run = createRun(
      db,
      createTestRun({ definitionHash: definitionPayload.hash, ticketId: ticket.id })
    )
  })

  afterEach(async () => {
    restoreClock()
    await destroyDb({ db, tempDir })
  })

  describe('claimLease', () => {
    it('claims a lease for a run', () => {
      const payload = createTestLease({ runId: run.id, ticketId: run.ticketId })

      const claimedLease = claimLease(db, payload)

      expect(claimedLease).toEqual(payload)
    })

    it('refuses a second lease on the same ticket', () => {
      const first = createTestLease({ runId: run.id, ticketId: run.ticketId })

      claimLease(db, first)
      const definitionPayload = createTestDefinition()
      adoptDefinition(db, definitionPayload)
      const secondTicket = createTicket(db, createTestTicket())
      const secondRun = createRun(
        db,
        createTestRun({ definitionHash: definitionPayload.hash, ticketId: secondTicket.id })
      )

      const second = createTestLease({ runId: secondRun.id, ticketId: run.ticketId })
      const claimSecond = () => claimLease(db, second)

      expect(claimSecond).toThrow('UNIQUE constraint failed: lease.ticket_id')
    })
  })

  // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
  describe('findLeaseByTicketId', () => {
    it('finds the lease a ticket holds', () => {
      const payload = createTestLease({ runId: run.id, ticketId: run.ticketId })

      claimLease(db, payload)
      const leaseByTicketId = findLeaseByTicketId(db, run.ticketId)

      expect(leaseByTicketId).toEqual(payload)
    })

    it('finds nothing for a ticket with no lease', () => {
      const leaseByTicketId = findLeaseByTicketId(db, run.ticketId)
      expect(leaseByTicketId).toBeUndefined()
    })
  })

  describe('releaseLease', () => {
    it('releases a lease, removing it', () => {
      const payload = createTestLease({ runId: run.id, ticketId: run.ticketId })

      claimLease(db, payload)
      const released = releaseLease(db, run.id)

      expect(released).toEqual(payload)
    })
  })

  describe('renewLease', () => {
    it('renews the heartbeat and expiry', () => {
      const payload = createTestLease({ runId: run.id, ticketId: run.ticketId })
      const update = { expiresAt: now + msLeaseTtl, lastHeartbeat: now }

      claimLease(db, payload)
      const renewed = renewLease(db, run.id, update)

      expect(renewed).toEqual({ ...payload, ...update })
    })
  })

  describe('removeExpiredLeases', () => {
    it('removes only the lease that is past its expiry', () => {
      const stale = createTestLease({
        expiresAt: now - msLeaseTtl,
        runId: run.id,
        ticketId: run.ticketId,
      })

      const definitionPayload = createTestDefinition()
      adoptDefinition(db, definitionPayload)
      const liveTicket = createTicket(db, createTestTicket())
      const liveRun = createRun(
        db,
        createTestRun({ definitionHash: definitionPayload.hash, ticketId: liveTicket.id })
      )

      const live = createTestLease({
        expiresAt: now + msLeaseTtl,
        runId: liveRun.id,
        ticketId: liveRun.ticketId,
      })
      claimLease(db, stale)
      claimLease(db, live)
      const expired = removeExpiredLeases(db, now)

      expect(expired).toEqual([stale])
    })
  })

  describe('findExpiredLeases', () => {
    it('finds the leases past their expiry', () => {
      const stale = createTestLease({
        expiresAt: now - msLeaseTtl,
        runId: run.id,
        ticketId: run.ticketId,
      })
      claimLease(db, stale)

      const expired = findExpiredLeases(db, now)

      expect(expired).toEqual([stale])
    })

    it('leaves the leases past their expiry in place', () => {
      const stale = createTestLease({
        expiresAt: now - msLeaseTtl,
        runId: run.id,
        ticketId: run.ticketId,
      })
      claimLease(db, stale)

      findExpiredLeases(db, now)
      const leaseByTicketId = findLeaseByTicketId(db, run.ticketId)

      expect(leaseByTicketId).toEqual(stale)
    })
  })

  describe('findLeases', () => {
    it('finds every lease, expired or not', () => {
      const live = createTestLease({
        expiresAt: now + msLeaseTtl,
        runId: run.id,
        ticketId: run.ticketId,
      })
      claimLease(db, live)

      const leases = findLeases(db)

      expect(leases).toEqual([live])
    })
  })
})
