import parseDuration from 'parse-duration'
import { closeStore } from '../../../db'
import { requireBoardByName } from '../../board'
import { loadConfig } from '../../definition'
import { releaseDaemon } from '../data-access'
import { acquireDaemonLock } from './acquire-daemon-lock-use-case'
import { AcquireDaemonLockState } from './acquire-daemon-lock-use-case.types'
import { openStore } from './open-store-use-case'
import { renewDaemonLock } from './renew-daemon-lock-use-case'
import type { RunDaemonInput, RunDaemonResult } from './run-daemon-use-case.types'
import { RunDaemonState } from './run-daemon-use-case.types'
import { runTick } from './run-tick-use-case'

const msLockGrace = 30_000
const msWakeInterval = 250

/**
 * Ticks until the signal aborts. One tick runs to its end before the next wait starts, so two
 * ticks never overlap. The wait is cut into short sleeps, so a stop is seen within one of them
 * and not after a whole tick interval. A project has one daemon: when another one holds the lock,
 * this one ticks not at all and answers with the one that does.
 */
export const runDaemon = async ({
  onReady,
  projectDir,
  signal,
}: RunDaemonInput): Promise<RunDaemonResult> => {
  const config = await loadConfig(projectDir)
  const board = await requireBoardByName({ name: config.board.adapter, projectDir })
  const tickInterval = parseDuration(config.policy.daemon.tickInterval)

  if (tickInterval) {
    const store = await openStore(projectDir)
    const { pid } = process
    const ttl = tickInterval + msLockGrace

    try {
      const { daemon, state } = acquireDaemonLock(store, { now: Date.now(), pid, ttl })

      if (state === AcquireDaemonLockState.Held) {
        return { daemon, state: RunDaemonState.AlreadyRunning }
      }

      onReady()

      let nextTickAt = Date.now()

      while (!signal.aborted) {
        if (Date.now() >= nextTickAt) {
          renewDaemonLock(store, { now: Date.now(), pid, ttl })
          await runTick(store, { board, now: Date.now(), projectDir, stages: config.stages })
          nextTickAt = Date.now() + tickInterval
        }

        // The sleep ends nothing: it paces the loop. A stop is seen when the loop comes back to
        // its condition, so a short sleep makes the stop fast and a tick still waits for nextTickAt.
        await Bun.sleep(msWakeInterval)
      }
    } finally {
      releaseDaemon(store, pid)
      closeStore(store)
    }
  }

  return { state: RunDaemonState.Stopped }
}
