import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { closeStore, locateStore, openStore } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import * as Utils from '../../../shared/utils'
import { advanceClock, freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { BoardSourceState } from '../../board'
import { createTestBoard } from '../../board/domain/board.fixtures'
import { initProject } from '../../definition/domain/init-project-use-case'
import { claimDaemon, findDaemon, releaseDaemon } from '../data-access'
import { createTestDaemon } from '../data-access/daemon.fixtures'
import { DaemonStopProblem } from './daemon.types'
import { stopDaemon } from './stop-daemon-use-case'
import { StopDaemonState } from './stop-daemon-use-case.types'

describe('stop-daemon-use-case', () => {
  const msLockTtl = 5000
  const msPollInterval = 250

  let projectDir: FilePath
  let now: number

  const useStore = <Result>(use: (store: ReturnType<typeof openStore>) => Result) => {
    const store = openStore(projectDir)
    const result = use(store)
    closeStore(store)

    return result
  }

  const holdLock = (overrides: Parameters<typeof createTestDaemon>[0] = {}) => {
    const daemon = createTestDaemon({
      expiresAt: now + msLockTtl,
      lastHeartbeat: now,
      pid: process.pid,
      startedAt: now,
      ...overrides,
    })
    useStore(store => claimDaemon(store, daemon))

    return daemon
  }

  const findLock = () => useStore(findDaemon)

  const startEndedProcess = async () => {
    const child = Bun.spawn(['true'])
    await child.exited

    return child.pid
  }

  beforeEach(async () => {
    now = freezeClock()
    projectDir = createTempDir()
    spyOn(Bun, 'sleep').mockImplementation(() => {
      advanceClock(msPollInterval)

      return Promise.resolve()
    })
    const board = createTestBoard({
      source: { state: BoardSourceState.Found, statuses: ['To Do', 'Done'] },
    })
    await initProject({ chooseBoard: async () => board, now, projectDir })
  })

  afterEach(async () => {
    restoreClock()
    await destroyTempDir(projectDir)
  })

  describe('stopDaemon', () => {
    it('finds nothing to stop when no daemon holds the lock', async () => {
      const stopDaemonResult = await stopDaemon({ projectDir })

      expect(stopDaemonResult).toEqual({ state: StopDaemonState.NotRunning })
    })

    it('finds nothing to stop when the project has no store', async () => {
      await Bun.$`rm -f ${locateStore(projectDir)}*`

      const stopDaemonResult = await stopDaemon({ projectDir })

      expect(stopDaemonResult).toEqual({ state: StopDaemonState.NotRunning })
    })

    it('signals the process that holds the lock', async () => {
      holdLock()
      const terminateProcess = spyOn(Utils, 'terminateProcess').mockImplementationOnce(pid => {
        useStore(store => releaseDaemon(store, pid))

        return true
      })

      await stopDaemon({ projectDir })

      expect(terminateProcess).toHaveBeenCalledWith(process.pid)
    })

    it('reports a daemon that ended on request', async () => {
      const daemon = holdLock()
      spyOn(Utils, 'terminateProcess').mockImplementationOnce(pid => {
        useStore(store => releaseDaemon(store, pid))

        return true
      })

      const stopDaemonResult = await stopDaemon({ projectDir })

      expect(stopDaemonResult).toEqual({ daemon, state: StopDaemonState.Stopped })
    })

    it('waits until the daemon frees the lock', async () => {
      holdLock()
      spyOn(Utils, 'terminateProcess').mockImplementationOnce(pid => {
        spyOn(Bun, 'sleep').mockImplementationOnce(() => {
          useStore(store => releaseDaemon(store, pid))

          return Promise.resolve()
        })

        return true
      })

      await stopDaemon({ projectDir })

      expect(findLock()).toBeUndefined()
    })

    it('removes a lock that ran out', async () => {
      const daemon = holdLock()
      advanceClock(msLockTtl + 1)

      const stopDaemonResult = await stopDaemon({ projectDir })

      expect(stopDaemonResult).toEqual({ daemon, state: StopDaemonState.Removed })
    })

    it('frees the lock that ran out', async () => {
      holdLock()
      advanceClock(msLockTtl + 1)

      await stopDaemon({ projectDir })

      expect(findLock()).toBeUndefined()
    })

    it('removes a lock whose process ended', async () => {
      const daemon = holdLock({ pid: await startEndedProcess() })

      const stopDaemonResult = await stopDaemon({ projectDir })

      expect(stopDaemonResult).toEqual({ daemon, state: StopDaemonState.Removed })
    })

    it('refuses a daemon of another user', async () => {
      const daemon = holdLock()
      spyOn(Utils, 'terminateProcess').mockReturnValueOnce(false)

      const stopTheDaemon = stopDaemon({ projectDir })

      await expect(stopTheDaemon).rejects.toThrow(
        expect.objectContaining({
          stoppedDaemonFailure: { daemon, problem: DaemonStopProblem.Denied },
        })
      )
    })

    it('fails when the daemon does not free the lock before it runs out', async () => {
      const daemon = holdLock()
      spyOn(Utils, 'terminateProcess').mockReturnValueOnce(true)

      const stopTheDaemon = stopDaemon({ projectDir })

      await expect(stopTheDaemon).rejects.toThrow(
        expect.objectContaining({
          stoppedDaemonFailure: { daemon, problem: DaemonStopProblem.Timeout },
        })
      )
    })

    it('leaves the lock with a daemon that does not stop', async () => {
      const daemon = holdLock()
      spyOn(Utils, 'terminateProcess').mockReturnValueOnce(true)

      await Promise.allSettled([stopDaemon({ projectDir })])

      expect(findLock()).toEqual(daemon)
    })
  })
})
