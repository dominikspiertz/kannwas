import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { chmodSync } from 'node:fs'
import type { Run } from '../../../db'
import {
  closeStore,
  EventKind,
  locateStore,
  openStore,
  RunOutcome,
  RunStopReason,
  TicketStatus,
} from '../../../db'
import type { FilePath } from '../../../shared/utils'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { withStore } from '../../../shared/utils/testing/store'
import { BoardSourceState } from '../../board'
import { createTestBoard } from '../../board/domain/board.fixtures'
import { adoptDefinition, findCurrentDefinition, initProject } from '../../definition'
import { createTestDefinition } from '../../definition/data-access/definition.fixtures'
import { createEvent } from '../../event'
import { createTestEvent } from '../../event/data-access/event.fixtures'
import { claimLease, createRun, VerdictKind } from '../../run'
import { createTestLease } from '../../run/data-access/lease.fixtures'
import { createTestRun } from '../../run/data-access/run.fixtures'
import type { Ticket } from '../../ticket'
import { createTicket, updateTicket } from '../../ticket'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import { claimDaemon } from '../data-access'
import { createTestDaemon } from '../data-access/daemon.fixtures'
import { DaemonProblem } from './daemon.types'
import { DispatchState } from './dispatch-service.types'
import { showTicket } from './show-ticket-use-case'
import { TicketDetailsError } from './ticket-details.errors'

const minute = 60_000
const secondAttempt = 2
const thirdAttempt = 3
const attempts = [1, secondAttempt, thirdAttempt]
const failureCount = 3
const readOnlyMode = 0o444

describe('show-ticket-use-case', () => {
  let projectDir: FilePath
  let now: number
  let ticket: Ticket
  let newestRun: Run

  beforeEach(async () => {
    now = freezeClock()
    projectDir = createTempDir()

    const board = createTestBoard({
      source: { state: BoardSourceState.Found, statuses: ['To Do', 'Done'] },
    })

    await initProject({ chooseBoard: async () => board, now, projectDir })

    const definition = withStore(projectDir, store => findCurrentDefinition(store))

    if (!definition) {
      throw new Error('init adopted no definition')
    }

    ticket = withStore(projectDir, store =>
      createTicket(
        store,
        createTestTicket({ failureCount, stageId: 'to-do', status: TicketStatus.Stalled })
      )
    )

    const runs = withStore(projectDir, store =>
      attempts.map(attempt =>
        createRun(
          store,
          createTestRun({
            attempt,
            closedAt: now - minute + attempt,
            definitionHash: definition.hash,
            outcome: RunOutcome.Failed,
            stageId: 'to-do',
            startedAt: now - 2 * minute + attempt,
            stopReason: RunStopReason.Interrupted,
            ticketId: ticket.id,
          })
        )
      )
    )

    const [lastRun] = runs.slice(-1)

    if (!lastRun) {
      throw new Error('no run was created')
    }

    newestRun = lastRun

    withStore(projectDir, store =>
      [EventKind.ToolCall, EventKind.Message, EventKind.ToolDenied].map((kind, seq) =>
        createEvent(store, createTestEvent({ at: now + seq, kind, runId: newestRun.id, seq }))
      )
    )
  })

  afterEach(async () => {
    restoreClock()
    await destroyTempDir(projectDir)
  })

  describe('showTicket', () => {
    const createInput = (overrides: Partial<Parameters<typeof showTicket>[0]> = {}) => ({
      now,
      projectDir,
      ticketExternalId: ticket.externalId,
      ...overrides,
    })

    // a write lands in the `-wal` file first and reaches the main file only at a checkpoint
    const readStoreFiles = async () =>
      await Promise.all(
        ['', '-wal'].map(
          async suffix =>
            new Uint8Array(await Bun.file(`${locateStore(projectDir)}${suffix}`).arrayBuffer())
        )
      )

    it('leaves the store files as they are', async () => {
      const storeFiles = await readStoreFiles()

      await showTicket(createInput())
      const storeFilesAfterShow = await readStoreFiles()

      expect(storeFilesAfterShow).toEqual(storeFiles)
    })

    it('reads a store whose files nobody may write', async () => {
      for (const suffix of ['', '-wal', '-shm']) {
        chmodSync(`${locateStore(projectDir)}${suffix}`, readOnlyMode)
      }

      const { externalId } = await showTicket(createInput())

      expect(externalId).toBe(ticket.externalId)
    })

    it('reads the store while another connection holds the write lock', async () => {
      const writer = openStore(projectDir)
      writer.run('BEGIN IMMEDIATE')

      const { externalId } = await showTicket(createInput())
      closeStore(writer)

      expect(externalId).toBe(ticket.externalId)
    })

    const claimLiveLease = () =>
      withStore(projectDir, store =>
        claimLease(
          store,
          createTestLease({ expiresAt: now + minute, runId: newestRun.id, ticketId: ticket.id })
        )
      )

    it('holds the ticket by its id on the board', async () => {
      const ticketDetails = await showTicket(createInput())

      expect(ticketDetails).toMatchObject({
        externalId: ticket.externalId,
        failureCount,
        reworkCount: ticket.reworkCount,
        stageId: 'to-do',
        status: TicketStatus.Stalled,
      })
    })

    it('holds the dispatch state of the ticket', async () => {
      const { dispatchState } = await showTicket(createInput())
      expect(dispatchState).toBe(DispatchState.Stalled)
    })

    it('says why the ticket stands where it is', async () => {
      const { condition } = await showTicket(createInput())
      expect(condition).toStartWith('Stalled: it failed 3 runs in a row.')
    })

    it('finds a ticket whose last two runs failed the same way stalling', async () => {
      withStore(projectDir, store =>
        updateTicket(store, ticket.id, {
          failureCount: failureCount - 1,
          status: TicketStatus.Errored,
        })
      )

      const { dispatchState } = await showTicket(createInput())

      expect(dispatchState).toBe(DispatchState.Stalling)
    })

    it('says a run works on the ticket while a daemon runs', async () => {
      claimLiveLease()
      withStore(projectDir, store => claimDaemon(store, createTestDaemon({ expiresAt: now })))

      const { condition } = await showTicket(createInput())

      expect(condition).toBe('A run works on it.')
    })

    it('says no daemon runs to close the run on the ticket when none holds the lock', async () => {
      claimLiveLease()

      const { condition } = await showTicket(createInput())

      expect(condition).toStartWith('A run holds it, but no daemon runs')
    })

    it('refuses a store whose definition it cannot read, as the daemon does', async () => {
      withStore(projectDir, store =>
        adoptDefinition(store, createTestDefinition({ adoptedAt: now + minute, configFile: '- a' }))
      )

      const showUnreadable = showTicket(createInput())

      await expect(showUnreadable).rejects.toThrow(
        expect.objectContaining({ unavailableDaemon: { problem: DaemonProblem.NoDefinition } })
      )
    })

    it('holds the newest run', async () => {
      const { run } = await showTicket(createInput())
      expect(run?.attempt).toBe(thirdAttempt)
    })

    it('holds the tool calls and refused tools of the newest run, oldest first', async () => {
      const { run } = await showTicket(createInput())
      const eventKinds = run?.events.map(({ kind }) => kind)

      expect(eventKinds).toEqual([EventKind.ToolCall, EventKind.ToolDenied])
    })

    it('holds the verdict the agent gave in the newest run', async () => {
      withStore(projectDir, store =>
        createEvent(
          store,
          createTestEvent({
            kind: EventKind.Report,
            payload: JSON.stringify({ verdict: { verdict: VerdictKind.Question } }),
            runId: newestRun.id,
            seq: 3,
          })
        )
      )

      const { run } = await showTicket(createInput())

      expect(run?.verdict).toBe(VerdictKind.Question)
    })

    it('holds no run for a ticket that never ran', async () => {
      const freshTicket = withStore(projectDir, store =>
        createTicket(store, createTestTicket({ stageId: 'to-do' }))
      )

      const ticketDetails = await showTicket(
        createInput({ ticketExternalId: freshTicket.externalId })
      )

      expect(ticketDetails).not.toHaveProperty('run')
    })

    it('refuses a ticket the store does not know', async () => {
      const showUnknown = showTicket(createInput({ ticketExternalId: 'NOPE-1' }))
      await expect(showUnknown).rejects.toThrow(TicketDetailsError)
    })

    it('refuses a directory that holds no store, as the daemon does', async () => {
      const showElsewhere = showTicket(createInput({ projectDir: `${projectDir}/elsewhere` }))

      await expect(showElsewhere).rejects.toThrow(
        expect.objectContaining({
          unavailableDaemon: expect.objectContaining({ problem: DaemonProblem.StoreMissing }),
        })
      )
    })
  })
})
