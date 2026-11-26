import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { CommandVerb, closeStore, openStore } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { BoardSourceState } from '../../board'
import { createTestBoard } from '../../board/domain/board.fixtures'
import { initProject } from '../../definition/domain/init-project-use-case'
import { createTicket } from '../../ticket'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import { claimDaemon, dequeueNextCommand } from '../data-access'
import { createTestDaemon } from '../data-access/daemon.fixtures'
import { CommandQueueError } from './queue.errors'
import { QueueProblem } from './queue.types'
import { queueCommand } from './queue-command-use-case'

describe('queue-command-use-case', () => {
  const msLockTtl = 5000

  let projectDir: FilePath
  let now: number

  function useStore<T>(use: (store: ReturnType<typeof openStore>) => T) {
    const store = openStore(projectDir)
    const result = use(store)
    closeStore(store)

    return result
  }

  beforeEach(async () => {
    now = freezeClock()
    projectDir = createTempDir()
    const board = createTestBoard({
      source: { state: BoardSourceState.Found, statuses: ['To Do', 'Done'] },
    })
    await initProject({ chooseBoard: async () => board, now, projectDir })
  })

  afterEach(async () => {
    restoreClock()
    await destroyTempDir(projectDir)
  })

  describe('queueCommand', () => {
    it('stores a command for the ticket with the id its card has', async () => {
      const ticket = useStore(store => createTicket(store, createTestTicket()))

      await queueCommand({
        now,
        projectDir,
        ticketExternalId: ticket.externalId,
        verb: CommandVerb.Run,
      })

      expect(useStore(store => dequeueNextCommand(store, now))).toMatchObject({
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

    it('says no daemon takes the command when none holds the lock', async () => {
      const ticket = useStore(store => createTicket(store, createTestTicket()))

      const { daemon } = await queueCommand({
        now,
        projectDir,
        ticketExternalId: ticket.externalId,
        verb: CommandVerb.Run,
      })

      expect(daemon).toBeUndefined()
    })

    it('treats an expired lock as no daemon', async () => {
      const ticket = useStore(store => createTicket(store, createTestTicket()))
      useStore(store => claimDaemon(store, createTestDaemon({ expiresAt: now - 1 })))

      const { daemon } = await queueCommand({
        now,
        projectDir,
        ticketExternalId: ticket.externalId,
        verb: CommandVerb.Run,
      })

      expect(daemon).toBeUndefined()
    })

    it('refuses a cancel when no daemon runs', async () => {
      const ticket = useStore(store => createTicket(store, createTestTicket()))

      const queueCancel = queueCommand({
        now,
        projectDir,
        ticketExternalId: ticket.externalId,
        verb: CommandVerb.Cancel,
      })

      await expect(queueCancel).rejects.toThrow(CommandQueueError)
    })

    it('names the daemon that holds the lock', async () => {
      const ticket = useStore(store => createTicket(store, createTestTicket()))
      const holder = createTestDaemon({ expiresAt: now + msLockTtl })
      useStore(store => claimDaemon(store, holder))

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
