import parseDuration from 'parse-duration'
import { closeStore } from '../../../db'
import { requireBoardByName } from '../../board'
import { loadConfig } from '../../definition'
import { openStore } from './open-store-use-case'
import type { RunDaemonInput } from './run-daemon-use-case.types'
import { runTick } from './run-tick-use-case'

/**
 * Ticks until the signal aborts. One tick runs to its end before the next wait starts, so two
 * ticks never overlap.
 */
export const runDaemon = async ({ onReady, projectDir, signal }: RunDaemonInput) => {
  const config = await loadConfig(projectDir)
  const board = await requireBoardByName({ name: config.board.adapter, projectDir })
  const tickInterval = parseDuration(config.policy.daemon.tickInterval)

  if (tickInterval) {
    const store = await openStore(projectDir)

    try {
      onReady()

      while (!signal.aborted) {
        await runTick(store, { board, now: Date.now(), projectDir, stages: config.stages })
        await Bun.sleep(tickInterval)
      }
    } finally {
      closeStore(store)
    }
  }
}
