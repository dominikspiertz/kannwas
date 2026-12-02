import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { RunOutcome, RunStopReason, TicketStatus } from '../../../db'
import { advanceClock, freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { adoptDefinition } from '../../definition'
import { createTestDefinition } from '../../definition/data-access/definition.fixtures'
import { createTicket, findTicketById } from '../../ticket'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import { claimLease, createRun, findLeaseByTicketId, findRunById } from '../data-access'
import { createTestLease } from '../data-access/lease.fixtures'
import { createTestRun } from '../data-access/run.fixtures'
import { sweepAbandonedLeases, sweepLeases } from './sweep-leases-use-case'

const msLeaseTtl = 60_000

describe('sweep-leases-use-case', () => {
  describe('sweepLeases', () => {
    let now: number
    let db: ReturnType<typeof createDb>['db']
    let tempDir: ReturnType<typeof createDb>['tempDir']
    let definitionHash: string
    let ticketId: string
    let runId: string
    let lastHeartbeat: number

    const startRunWithLease = (expiresAt: number) => {
      const ticket = createTicket(db, createTestTicket({ status: TicketStatus.None }))
      const run = createRun(
        db,
        createTestRun({ definitionHash, stageId: ticket.stageId, ticketId: ticket.id })
      )

      claimLease(
        db,
        createTestLease({ expiresAt, lastHeartbeat, runId: run.id, ticketId: ticket.id })
      )

      return { runId: run.id, ticketId: ticket.id }
    }

    beforeEach(() => {
      now = freezeClock()
      ;({ db, tempDir } = createDb())
      const definition = adoptDefinition(db, createTestDefinition())
      definitionHash = definition.hash
      lastHeartbeat = now - msLeaseTtl
      ;({ runId, ticketId } = startRunWithLease(now - 1))
    })

    afterEach(async () => {
      restoreClock()
      await destroyDb({ db, tempDir })
    })

    it('closes a run whose lease expired as stranded and failed', () => {
      sweepLeases(db, { now, runs: new Map() })
      const run = findRunById(db, runId)

      expect(run).toMatchObject({
        outcome: RunOutcome.Failed,
        stopReason: RunStopReason.Stranded,
      })
    })

    it('counts the failure on the ticket', () => {
      sweepLeases(db, { now, runs: new Map() })
      const ticket = findTicketById(db, ticketId)

      expect(ticket?.failureCount).toBe(1)
    })

    it('says the session stopped at the last heartbeat and the run closed now', () => {
      sweepLeases(db, { now, runs: new Map() })
      const run = findRunById(db, runId)

      expect(run).toMatchObject({ closedAt: now, stoppedAt: lastHeartbeat })
    })

    it('says why the run was stranded', () => {
      sweepLeases(db, { now, runs: new Map() })
      const run = findRunById(db, runId)

      expect(run?.error).toBe('The lease of the run expired, so nobody was working on it.')
    })

    it('frees the lease of the ticket', () => {
      sweepLeases(db, { now, runs: new Map() })
      const lease = findLeaseByTicketId(db, ticketId)

      expect(lease).toBeUndefined()
    })

    it('leaves the ticket errored', () => {
      sweepLeases(db, { now, runs: new Map() })
      const ticket = findTicketById(db, ticketId)

      expect(ticket?.status).toBe(TicketStatus.Errored)
    })

    it('answers with the runs it closed', () => {
      const strandedRuns = sweepLeases(db, { now, runs: new Map() })
      expect(strandedRuns).toMatchObject([{ id: runId }])
    })

    it('leaves a lease that has not expired', () => {
      const live = startRunWithLease(now + msLeaseTtl)

      sweepLeases(db, { now, runs: new Map() })
      const liveRun = findRunById(db, live.runId)

      expect(liveRun?.closedAt).toBeNull()
    })

    it('leaves the lease of a run that works in this process', () => {
      sweepLeases(db, { now, runs: new Map([[ticketId, Promise.resolve()]]) })
      const run = findRunById(db, runId)

      expect(run?.closedAt).toBeNull()
    })

    it('closes it once the run is no longer live', () => {
      sweepLeases(db, { now, runs: new Map([[ticketId, Promise.resolve()]]) })
      advanceClock(1)

      const strandedRuns = sweepLeases(db, { now, runs: new Map() })

      expect(strandedRuns).toMatchObject([{ id: runId }])
    })
  })

  describe('sweepAbandonedLeases', () => {
    let now: number
    let db: ReturnType<typeof createDb>['db']
    let tempDir: ReturnType<typeof createDb>['tempDir']
    let runId: string

    beforeEach(() => {
      now = freezeClock()
      ;({ db, tempDir } = createDb())
      const { hash } = adoptDefinition(db, createTestDefinition())
      const ticket = createTicket(db, createTestTicket())
      const run = createRun(
        db,
        createTestRun({ definitionHash: hash, stageId: ticket.stageId, ticketId: ticket.id })
      )
      claimLease(
        db,
        createTestLease({ expiresAt: now + msLeaseTtl, runId: run.id, ticketId: ticket.id })
      )
      runId = run.id
    })

    afterEach(async () => {
      restoreClock()
      await destroyDb({ db, tempDir })
    })

    it('closes the run of a lease that has not expired as stranded', () => {
      sweepAbandonedLeases(db)
      const run = findRunById(db, runId)

      expect(run).toMatchObject({ stopReason: RunStopReason.Stranded })
    })

    it('answers with the runs it closed', () => {
      const strandedRuns = sweepAbandonedLeases(db)
      expect(strandedRuns).toMatchObject([{ id: runId }])
    })
  })
})
