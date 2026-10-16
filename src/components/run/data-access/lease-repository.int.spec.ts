import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { putDefinitionIfAbsent } from '../../definition'
import { createTestDefinition } from '../../definition/data-access/definition.fixtures'
import { createTicket } from '../../ticket'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import { createTestLease } from './lease.fixtures'
import {
  claimLease,
  findLeaseByTicketId,
  releaseLease,
  removeExpiredLeases,
  renewLease,
} from './lease-repository'
import { createTestRun } from './run.fixtures'
import { startRun } from './run-repository'

describe('lease-repository', () => {
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']
  let run: ReturnType<typeof startRun>

  beforeEach(() => {
    ;({ db, tempDir } = createDb())

    const definitionPayload = createTestDefinition()
    putDefinitionIfAbsent(db, definitionPayload)
    const ticket = createTicket(db, createTestTicket())
    run = startRun(
      db,
      createTestRun({ definitionHash: definitionPayload.hash, ticketId: ticket.id })
    )
  })

  afterEach(async () => {
    await destroyDb({ db, tempDir })
  })

  it('claims a lease for a run', () => {
    const payload = createTestLease({ runId: run.id, ticketId: run.ticketId })

    const claimed = claimLease(db, payload)

    expect(claimed).toEqual(payload)
  })

  it('refuses a second lease on the same ticket', () => {
    const first = createTestLease({ runId: run.id, ticketId: run.ticketId })

    claimLease(db, first)
    const definitionPayload = createTestDefinition()
    putDefinitionIfAbsent(db, definitionPayload)
    const secondTicket = createTicket(db, createTestTicket())
    const secondRun = startRun(
      db,
      createTestRun({ definitionHash: definitionPayload.hash, ticketId: secondTicket.id })
    )

    const second = createTestLease({ runId: secondRun.id, ticketId: run.ticketId })

    expect(() => claimLease(db, second)).toThrow()
  })

  it('finds the lease a ticket holds', () => {
    const payload = createTestLease({ runId: run.id, ticketId: run.ticketId })

    claimLease(db, payload)
    const found = findLeaseByTicketId(db, run.ticketId)

    expect(found).toEqual(payload)
  })

  it('finds nothing for a ticket with no lease', () => {
    const found = findLeaseByTicketId(db, run.ticketId)
    expect(found).toBeUndefined()
  })

  it('releases a lease, removing it', () => {
    const payload = createTestLease({ runId: run.id, ticketId: run.ticketId })

    claimLease(db, payload)
    const released = releaseLease(db, run.id)

    expect(released).toEqual(payload)
  })

  it('renews the heartbeat and expiry', () => {
    const payload = createTestLease({ runId: run.id, ticketId: run.ticketId })
    const update = { expiresAt: 9000, lastHeartbeat: 8000 }

    claimLease(db, payload)
    const renewed = renewLease(db, run.id, update)

    expect(renewed).toEqual({ ...payload, ...update })
  })

  it('removes only the lease that is past its expiry', () => {
    const now = 3000
    const stale = createTestLease({ expiresAt: 1000, runId: run.id, ticketId: run.ticketId })

    const definitionPayload = createTestDefinition()
    putDefinitionIfAbsent(db, definitionPayload)
    const liveTicket = createTicket(db, createTestTicket())
    const liveRun = startRun(
      db,
      createTestRun({ definitionHash: definitionPayload.hash, ticketId: liveTicket.id })
    )

    const live = createTestLease({ expiresAt: 5000, runId: liveRun.id, ticketId: liveRun.ticketId })
    claimLease(db, stale)
    claimLease(db, live)
    const expired = removeExpiredLeases(db, now)

    expect(expired).toEqual([stale])
  })
})
