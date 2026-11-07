import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { closeStore, openStore } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import { advanceClock, freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import type { BoardTicket } from '../../board'
import * as Board from '../../board'
import { BoardSourceState, BoardUnavailableError } from '../../board'
import { createTestBoard, createTestBoardTicket } from '../../board/domain/board.fixtures'
import { InvalidConfigError } from '../../definition'
import { createTestConfig } from '../../definition/domain/config.fixtures'
import { initProject } from '../../definition/domain/init-project-use-case'
import { findTicketByExternalId } from '../../ticket'
import { claimDaemon, findDaemon, releaseDaemon } from '../data-access'
import { createTestDaemon } from '../data-access/daemon.fixtures'
import { DaemonProblem } from './daemon.types'
import { runDaemon } from './run-daemon-use-case'
import { RunDaemonState } from './run-daemon-use-case.types'

describe('run-daemon-use-case', () => {
  const { stages } = createTestConfig()
  const statuses = stages.map(({ label }) => label)
  const [firstStatus] = statuses
  const tickCount = 3
  const msTickInterval = 1000
  const msWakeInterval = 250

  let projectDir: FilePath
  let controller: AbortController
  let onReady: () => void
  let onTickError: (error: Error) => void

  const stopAfterThisTick = (tickets: BoardTicket[] = []) => {
    controller.abort()

    return Promise.resolve(tickets)
  }

  const createBoard = () => createTestBoard({ source: { state: BoardSourceState.Found, statuses } })

  const useBoard = (board: ReturnType<typeof createBoard> | undefined) =>
    // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
    spyOn(Board, 'findBoardByName').mockReturnValueOnce(board)

  const otherPid = process.ppid
  const msLockTtl = 60_000

  // Replaces whoever holds the lock with a daemon of another process.
  const holdLockAsOtherDaemon = () => {
    const store = openStore(projectDir)
    releaseDaemon(store, process.pid)
    claimDaemon(
      store,
      createTestDaemon({
        expiresAt: Date.now() + msLockTtl,
        lastHeartbeat: Date.now(),
        pid: otherPid,
      })
    )
    closeStore(store)
  }

  const findLockHolder = () => {
    const store = openStore(projectDir)
    const daemon = findDaemon(store)
    closeStore(store)

    return daemon
  }

  beforeEach(async () => {
    const now = freezeClock()
    projectDir = createTempDir()
    controller = new AbortController()
    onReady = mock()
    onTickError = mock()
    spyOn(Bun, 'sleep').mockImplementation(() => {
      advanceClock(msWakeInterval)

      return Promise.resolve()
    })
    await initProject({ chooseBoard: async () => createBoard(), now, projectDir })
  })

  afterEach(async () => {
    restoreClock()
    await destroyTempDir(projectDir)
  })

  describe('runDaemon', () => {
    it('adopts a task that is on the board', async () => {
      const board = createBoard()
      const boardTicket = createTestBoardTicket({ status: firstStatus })
      spyOn(board, 'snapshot').mockImplementationOnce(() => stopAfterThisTick([boardTicket]))
      useBoard(board)

      await runDaemon({ onReady, onTickError, projectDir, signal: controller.signal })

      const store = openStore(projectDir)
      const ticket = findTicketByExternalId(store, boardTicket.id)
      closeStore(store)

      expect(ticket).toBeDefined()
    })

    it('brings a store of an older version up to date before it ticks', async () => {
      const board = createBoard()
      spyOn(board, 'snapshot').mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)
      const olderStore = openStore(projectDir)
      olderStore.$client.run('alter table definition drop column system_prompt')
      olderStore.$client.run(
        'delete from __drizzle_migrations where created_at = (select max(created_at) from __drizzle_migrations)'
      )
      closeStore(olderStore)

      await runDaemon({ onReady, onTickError, projectDir, signal: controller.signal })

      const store = openStore(projectDir)
      const columns = store.$client
        .query<{ name: string }, []>("select name from pragma_table_info('definition')")
        .all()
      closeStore(store)

      expect(columns.map(({ name }) => name)).toContain('system_prompt')
    })

    it('ticks until the signal aborts', async () => {
      const board = createBoard()
      const snapshot = spyOn(board, 'snapshot')
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)

      await runDaemon({ onReady, onTickError, projectDir, signal: controller.signal })

      expect(snapshot.mock.calls).toEqual(Array.from({ length: tickCount }, () => [projectDir]))
    })

    it('waits the tick interval between two ticks', async () => {
      const board = createBoard()
      let firstTickAt = 0
      let secondTickAt = 0
      spyOn(board, 'snapshot')
        .mockImplementationOnce(() => {
          firstTickAt = Date.now()

          return Promise.resolve([])
        })
        .mockImplementationOnce(() => {
          secondTickAt = Date.now()

          return stopAfterThisTick()
        })
      useBoard(board)

      await runDaemon({ onReady, onTickError, projectDir, signal: controller.signal })

      expect(secondTickAt - firstTickAt).toBe(msTickInterval)
    })

    it('stops during the wait without another tick', async () => {
      const board = createBoard()
      const snapshot = spyOn(board, 'snapshot').mockResolvedValueOnce([])
      spyOn(Bun, 'sleep').mockImplementationOnce(() => {
        controller.abort()

        return Promise.resolve()
      })
      useBoard(board)

      await runDaemon({ onReady, onTickError, projectDir, signal: controller.signal })

      expect(snapshot.mock.calls).toEqual([[projectDir]])
    })

    it('keeps ticking after a tick fails', async () => {
      const board = createBoard()
      const snapshot = spyOn(board, 'snapshot')
        .mockRejectedValueOnce(new Error('backlog failed'))
        .mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)

      await runDaemon({ onReady, onTickError, projectDir, signal: controller.signal })

      expect(snapshot.mock.calls).toEqual([[projectDir], [projectDir]])
    })

    it('reports the error of a tick that failed', async () => {
      const board = createBoard()
      const error = new Error('backlog failed')
      spyOn(board, 'snapshot')
        .mockRejectedValueOnce(error)
        .mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)

      await runDaemon({ onReady, onTickError, projectDir, signal: controller.signal })

      expect(onTickError).toHaveBeenCalledWith(error)
    })

    it('waits the tick interval after a tick that failed', async () => {
      const board = createBoard()
      let firstTickAt = 0
      let secondTickAt = 0
      spyOn(board, 'snapshot')
        .mockImplementationOnce(() => {
          firstTickAt = Date.now()

          return Promise.reject(new Error('backlog failed'))
        })
        .mockImplementationOnce(() => {
          secondTickAt = Date.now()

          return stopAfterThisTick()
        })
      useBoard(board)

      await runDaemon({ onReady, onTickError, projectDir, signal: controller.signal })

      expect(secondTickAt - firstTickAt).toBe(msTickInterval)
    })

    it('says it is ready before the first tick', async () => {
      const board = createBoard()
      spyOn(board, 'snapshot').mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)

      await runDaemon({ onReady, onTickError, projectDir, signal: controller.signal })

      expect(onReady).toHaveBeenCalledTimes(1)
    })

    it('holds the lock while it ticks', async () => {
      const board = createBoard()
      let lockHolder: ReturnType<typeof findLockHolder>
      spyOn(board, 'snapshot').mockImplementationOnce(() => {
        lockHolder = findLockHolder()

        return stopAfterThisTick()
      })
      useBoard(board)

      await runDaemon({ onReady, onTickError, projectDir, signal: controller.signal })

      expect(lockHolder).toMatchObject({ pid: process.pid })
    })

    it('frees the lock when it stops', async () => {
      const board = createBoard()
      spyOn(board, 'snapshot').mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)

      await runDaemon({ onReady, onTickError, projectDir, signal: controller.signal })

      expect(findLockHolder()).toBeUndefined()
    })

    it('says it stopped when the signal aborts', async () => {
      const board = createBoard()
      spyOn(board, 'snapshot').mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)

      const runDaemonResult = await runDaemon({
        onReady,
        onTickError,
        projectDir,
        signal: controller.signal,
      })

      expect(runDaemonResult).toEqual({ state: RunDaemonState.Stopped })
    })

    it('answers with the daemon that runs when another one holds the lock', async () => {
      useBoard(createBoard())
      holdLockAsOtherDaemon()

      const runDaemonResult = await runDaemon({
        onReady,
        onTickError,
        projectDir,
        signal: controller.signal,
      })

      expect(runDaemonResult).toMatchObject({
        daemon: { pid: otherPid },
        state: RunDaemonState.AlreadyRunning,
      })
    })

    it('does not tick when another daemon holds the lock', async () => {
      const board = createBoard()
      const snapshot = spyOn(board, 'snapshot')
      useBoard(board)
      holdLockAsOtherDaemon()

      await runDaemon({ onReady, onTickError, projectDir, signal: controller.signal })

      expect(snapshot.mock.calls).toEqual([])
    })

    it('leaves the lock with the daemon that holds it', async () => {
      useBoard(createBoard())
      holdLockAsOtherDaemon()

      await runDaemon({ onReady, onTickError, projectDir, signal: controller.signal })

      expect(findLockHolder()).toMatchObject({ pid: otherPid })
    })

    it('stays quiet when another daemon holds the lock', async () => {
      useBoard(createBoard())
      holdLockAsOtherDaemon()

      await runDaemon({ onReady, onTickError, projectDir, signal: controller.signal })

      expect(onReady).not.toHaveBeenCalled()
    })

    it('stops when another daemon took the lock over', async () => {
      const board = createBoard()
      spyOn(board, 'snapshot').mockImplementationOnce(() => {
        holdLockAsOtherDaemon()

        return Promise.resolve([])
      })
      useBoard(board)

      const daemon = runDaemon({ onReady, onTickError, projectDir, signal: controller.signal })

      await expect(daemon).rejects.toThrow(
        expect.objectContaining({ unavailableDaemon: { problem: DaemonProblem.LockLost } })
      )
    })

    it('stays quiet when the project is refused', async () => {
      const emptyDir = createTempDir()

      const daemon = runDaemon({
        onReady,
        onTickError,
        projectDir: emptyDir,
        signal: controller.signal,
      })

      await Promise.allSettled([daemon])

      expect(onReady).not.toHaveBeenCalled()
      await destroyTempDir(emptyDir)
    })

    it('refuses a config that names a board nobody drives', async () => {
      useBoard(undefined)

      const daemon = runDaemon({ onReady, onTickError, projectDir, signal: controller.signal })

      await expect(daemon).rejects.toThrow(BoardUnavailableError)
    })

    it('refuses a directory that is no project', async () => {
      const emptyDir = createTempDir()

      const daemon = runDaemon({
        onReady,
        onTickError,
        projectDir: emptyDir,
        signal: controller.signal,
      })

      await expect(daemon).rejects.toThrow(InvalidConfigError)
      await destroyTempDir(emptyDir)
    })
  })
})
