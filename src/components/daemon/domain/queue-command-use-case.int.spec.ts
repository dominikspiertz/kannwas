import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { YAML } from 'bun'
import {
  CommandVerb,
  closeStore,
  migrateStore,
  openStore,
  removeStore,
  TicketStatus,
} from '../../../db'
import type { FilePath } from '../../../shared/utils'
import { resolveAgentsDir, resolveInstanceDir } from '../../../shared/utils'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { withStore } from '../../../shared/utils/testing/store'
import { BoardSourceState } from '../../board'
import { createTestBoard } from '../../board/domain/board.fixtures'
import { findCurrentDefinition, initProject, syncDefinition } from '../../definition'
import { createTestAgent, createTestAgentFile } from '../../definition/domain/agent.fixtures'
import { createTestConfig } from '../../definition/domain/config.fixtures'
import { claimLease, createRun } from '../../run'
import { createTestLease } from '../../run/data-access/lease.fixtures'
import { createTestRun } from '../../run/data-access/run.fixtures'
import { createTicket } from '../../ticket'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import { claimDaemon, dequeueNextCommand } from '../data-access'
import { createTestDaemon } from '../data-access/daemon.fixtures'
import { DaemonProblem } from './daemon.types'
import { QueueProblem } from './queue.types'
import { queueCommand } from './queue-command-use-case'

describe('queue-command-use-case', () => {
  const msLockTtl = 5000
  /**
   * The definition with the test agent is adopted after the one init adopted.
   */
  const msAfterInit = 1

  let projectDir: FilePath
  let now: number

  const stageWithAgent = 'to-do'
  const stageWithoutAgent = 'done'

  const giveStageAnAgent = async () => {
    const agent = createTestAgent()
    const agentFile = createTestAgentFile(agent)
    const config = createTestConfig({
      stages: [
        { agent: agent.id, id: stageWithAgent, label: 'To Do' },
        { id: stageWithoutAgent, label: 'Done', terminal: true },
      ],
    })

    await Bun.write(`${resolveAgentsDir(projectDir)}/${agentFile.fileName}`, agentFile.text)
    await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, YAML.stringify(config))

    const store = openStore(projectDir)

    try {
      await syncDefinition(store, { now: now + msAfterInit, projectDir })
    } finally {
      closeStore(store)
    }
  }

  const createTicketInStage = (stageId: string, status: TicketStatus = TicketStatus.None) =>
    withStore(projectDir, store => createTicket(store, createTestTicket({ stageId, status })))

  beforeEach(async () => {
    now = freezeClock()
    projectDir = createTempDir()
    const board = createTestBoard({
      source: { state: BoardSourceState.Found, statuses: ['To Do', 'Done'] },
    })
    await initProject({ chooseBoard: async () => board, now, projectDir })
    await giveStageAnAgent()
  })

  afterEach(async () => {
    restoreClock()
    await destroyTempDir(projectDir)
  })

  describe('queueCommand', () => {
    it('stores a command for the ticket with the id it has on the board', async () => {
      const ticket = withStore(projectDir, store =>
        createTicket(store, createTestTicket({ stageId: stageWithAgent }))
      )

      await queueCommand({
        now,
        projectDir,
        ticketExternalId: ticket.externalId,
        verb: CommandVerb.Run,
      })
      const queuedCommand = withStore(projectDir, store => dequeueNextCommand(store, now))

      expect(queuedCommand).toMatchObject({
        ticketId: ticket.id,
        verb: CommandVerb.Run,
      })
    })

    it('refuses a ticket the store does not know', async () => {
      const queueUnknown = queueCommand({
        now,
        projectDir,
        ticketExternalId: 'NOPE-1',
        verb: CommandVerb.Cancel,
      })

      await expect(queueUnknown).rejects.toThrow(
        expect.objectContaining({
          unavailableQueue: { problem: QueueProblem.UnknownTicket, ticketExternalId: 'NOPE-1' },
        })
      )
    })

    it('names no daemon when none holds the lock', async () => {
      const ticket = withStore(projectDir, store =>
        createTicket(store, createTestTicket({ stageId: stageWithAgent }))
      )

      const { daemon } = await queueCommand({
        now,
        projectDir,
        ticketExternalId: ticket.externalId,
        verb: CommandVerb.Run,
      })

      expect(daemon).toBeUndefined()
    })

    it('treats an expired lock as no daemon', async () => {
      const ticket = withStore(projectDir, store =>
        createTicket(store, createTestTicket({ stageId: stageWithAgent }))
      )
      withStore(projectDir, store => claimDaemon(store, createTestDaemon({ expiresAt: now - 1 })))

      const { daemon } = await queueCommand({
        now,
        projectDir,
        ticketExternalId: ticket.externalId,
        verb: CommandVerb.Run,
      })

      expect(daemon).toBeUndefined()
    })

    it('refuses a cancel when no daemon runs', async () => {
      const ticket = createTicketInStage(stageWithAgent)

      const queueCancel = queueCommand({
        now,
        projectDir,
        ticketExternalId: ticket.externalId,
        verb: CommandVerb.Cancel,
      })

      await expect(queueCancel).rejects.toThrow(
        expect.objectContaining({
          unavailableQueue: { problem: QueueProblem.NoDaemon, verb: CommandVerb.Cancel },
        })
      )
    })

    it('finds the ticket by an id that differs from the board in case only', async () => {
      const ticket = createTicketInStage(stageWithAgent)

      await queueCommand({
        now,
        projectDir,
        ticketExternalId: ticket.externalId.toLowerCase(),
        verb: CommandVerb.Run,
      })
      const queuedCommand = withStore(projectDir, store => dequeueNextCommand(store, now))

      expect(queuedCommand).toMatchObject({
        ticketId: ticket.id,
      })
    })

    it('refuses a run on a ticket a run works on', async () => {
      const ticket = createTicketInStage(stageWithAgent, TicketStatus.Working)
      withStore(projectDir, store =>
        claimDaemon(store, createTestDaemon({ expiresAt: now + msLockTtl }))
      )

      const queueRun = queueCommand({
        now,
        projectDir,
        ticketExternalId: ticket.externalId,
        verb: CommandVerb.Run,
      })

      await expect(queueRun).rejects.toThrow(
        expect.objectContaining({ unavailableQueue: { problem: QueueProblem.RunInProgress } })
      )
    })

    it('queues a run on a ticket a run holds when no daemon runs, since it sweeps on its start', async () => {
      const ticket = createTicketInStage(stageWithAgent, TicketStatus.Working)

      await queueCommand({
        now,
        projectDir,
        ticketExternalId: ticket.externalId,
        verb: CommandVerb.Run,
      })
      const queuedCommand = withStore(projectDir, store => dequeueNextCommand(store, now))

      expect(queuedCommand).toMatchObject({
        ticketId: ticket.id,
      })
    })

    it('refuses a run on a ticket that holds a lease', async () => {
      const ticket = createTicketInStage(stageWithAgent)
      withStore(projectDir, store =>
        claimDaemon(store, createTestDaemon({ expiresAt: now + msLockTtl }))
      )
      const definition = withStore(projectDir, store => findCurrentDefinition(store))
      const run = withStore(projectDir, store =>
        createRun(store, createTestRun({ definitionHash: definition?.hash, ticketId: ticket.id }))
      )
      withStore(projectDir, store =>
        claimLease(
          store,
          createTestLease({ expiresAt: now + msLockTtl, runId: run.id, ticketId: ticket.id })
        )
      )

      const queueRun = queueCommand({
        now,
        projectDir,
        ticketExternalId: ticket.externalId,
        verb: CommandVerb.Run,
      })

      await expect(queueRun).rejects.toThrow(
        expect.objectContaining({ unavailableQueue: { problem: QueueProblem.RunInProgress } })
      )
    })

    it('refuses a run on a ticket whose stage has no agent', async () => {
      const ticket = createTicketInStage(stageWithoutAgent)

      const queueRun = queueCommand({
        now,
        projectDir,
        ticketExternalId: ticket.externalId,
        verb: CommandVerb.Run,
      })

      await expect(queueRun).rejects.toThrow(
        expect.objectContaining({
          unavailableQueue: { problem: QueueProblem.NoAgent, stageId: stageWithoutAgent },
        })
      )
    })

    it('refuses a run in a store that holds no definition', async () => {
      await removeStore(projectDir)
      const store = openStore(projectDir)
      await migrateStore(store)
      closeStore(store)
      const ticket = createTicketInStage(stageWithAgent)

      const queueRun = queueCommand({
        now,
        projectDir,
        ticketExternalId: ticket.externalId,
        verb: CommandVerb.Run,
      })

      await expect(queueRun).rejects.toThrow(
        expect.objectContaining({ unavailableDaemon: { problem: DaemonProblem.NoDefinition } })
      )
    })

    it('refuses a cancel on a ticket no run works on', async () => {
      const ticket = createTicketInStage(stageWithAgent)
      withStore(projectDir, store =>
        claimDaemon(store, createTestDaemon({ expiresAt: now + msLockTtl }))
      )

      const queueCancel = queueCommand({
        now,
        projectDir,
        ticketExternalId: ticket.externalId,
        verb: CommandVerb.Cancel,
      })

      await expect(queueCancel).rejects.toThrow(
        expect.objectContaining({ unavailableQueue: { problem: QueueProblem.NoRun } })
      )
    })

    it('queues a cancel on a ticket a run works on when a daemon runs', async () => {
      const ticket = createTicketInStage(stageWithAgent, TicketStatus.Working)
      withStore(projectDir, store =>
        claimDaemon(store, createTestDaemon({ expiresAt: now + msLockTtl }))
      )

      await queueCommand({
        now,
        projectDir,
        ticketExternalId: ticket.externalId,
        verb: CommandVerb.Cancel,
      })
      const queuedCommand = withStore(projectDir, store => dequeueNextCommand(store, now))

      expect(queuedCommand).toMatchObject({
        ticketId: ticket.id,
        verb: CommandVerb.Cancel,
      })
    })

    it('names the daemon that holds the lock', async () => {
      const ticket = withStore(projectDir, store =>
        createTicket(store, createTestTicket({ stageId: stageWithAgent }))
      )
      const holder = createTestDaemon({ expiresAt: now + msLockTtl })
      withStore(projectDir, store => claimDaemon(store, holder))

      const { daemon } = await queueCommand({
        now,
        projectDir,
        ticketExternalId: ticket.externalId,
        verb: CommandVerb.Run,
      })

      expect(daemon).toEqual(holder)
    })
  })
})
