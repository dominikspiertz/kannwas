import type { Daemon, Store } from '../../../db'
import { closeStore, migrateStore } from '../../../db'
import { convertDurationToMs, convertToError } from '../../../shared/utils'
import { requireBoardByName } from '../../board'
import type { AdoptConfigResult } from '../../definition'
import { loadConfig } from '../../definition'
import { sweepAbandonedLeases } from '../../run'
import { releaseDaemon } from '../data-access'
import { acquireDaemonLock } from './acquire-daemon-lock-use-case'
import { AcquireDaemonLockState } from './acquire-daemon-lock-use-case.types'
import { DaemonUnavailableError } from './daemon.errors'
import { DaemonProblem } from './daemon.types'
import type { CurrentRuns } from './dispatch-tickets-use-case.types'
import { openStore } from './open-store-use-case'
import { renewDaemonLock } from './renew-daemon-lock-use-case'
import type {
  BootstrapDaemonInput,
  RunDaemonInput,
  RunDaemonResult,
  RunTickAndCaptureOutcomeInput,
  TickOutcome,
} from './run-daemon-use-case.types'
import { RunDaemonState } from './run-daemon-use-case.types'
import { runTick } from './run-tick-use-case'
import {
  createAdoptionNotices,
  createReadyNotices,
  createReleaseErrorNotice,
  createRunClosedNotice,
  createRunErrorNotice,
  createTickErrorNotices,
  createTickNotices,
  describeRefusal,
} from './tick-notice-service'

const msLockGrace = 30_000
const msWakeInterval = 250

/**
 * Renews the lock and runs a tick, and tells what a person should read about it. A failing renewal
 * or tick (a busy store, say) is reported and the daemon goes on: the next tick runs the
 * same pass again. A lost lock is the one failure that stops the daemon. The answer is what the next
 * tick compares itself with, so a refusal or a failure is told once.
 */
const runTickAndCaptureOutcome = async (
  store: Store,
  { ttl, ...input }: RunTickAndCaptureOutcomeInput,
  onNotice: RunDaemonInput['onNotice'],
  previousOutcome: TickOutcome
): Promise<TickOutcome> => {
  let { refusalReason } = previousOutcome

  // The adoption is told as soon as it is made, so a step of the tick that fails after it does not
  // hide it.
  const captureAdoption = (adoption: AdoptConfigResult) => {
    for (const notice of createAdoptionNotices(adoption, refusalReason)) {
      onNotice(notice)
    }

    refusalReason = describeRefusal(adoption)
  }

  try {
    renewDaemonLock(store, { now: input.now, pid: input.pid, ttl })

    const runTickResult = await runTick(store, { ...input, onAdoption: captureAdoption })

    for (const notice of createTickNotices(runTickResult)) {
      onNotice(notice)
    }

    return { refusalReason }
  } catch (error) {
    if (
      error instanceof DaemonUnavailableError &&
      error.unavailableDaemon.problem === DaemonProblem.LockLost
    ) {
      throw error
    }

    const tickError = convertToError(error)

    for (const notice of createTickErrorNotices(tickError, previousOutcome.errorMessage)) {
      onNotice(notice)
    }

    return { errorMessage: tickError.message, refusalReason }
  }
}

// A store another process holds at the stop must not hide how the daemon stopped, or keep the
// store open: the row it leaves names a dead pid, and the next daemon takes it over.
const releaseDaemonOrWarn = (
  store: Store,
  pid: Daemon['pid'],
  onNotice: RunDaemonInput['onNotice']
) => {
  try {
    releaseDaemon(store, pid)
  } catch (error) {
    onNotice(createReleaseErrorNotice(convertToError(error)))
  }
}

const loadDaemonSettings = async (projectDir: RunDaemonInput['projectDir']) => {
  const config = await loadConfig(projectDir)
  const board = await requireBoardByName({ name: config.board.adapter, projectDir })

  return { board, tickInterval: convertDurationToMs(config.policy.daemon.tickInterval) }
}

// Brings the store up to date, takes the lock of the project, and closes what a dead daemon left.
// The answer is the daemon that holds the lock when it is another one.
const bootstrapDaemon = async (
  store: Store,
  { onNotice, pid, projectDir, ttl }: BootstrapDaemonInput
): Promise<Daemon | undefined> => {
  await migrateStore(store)

  const { daemon, state } = acquireDaemonLock(store, { now: Date.now(), pid, ttl })

  if (state === AcquireDaemonLockState.Held) {
    return daemon
  }

  for (const notice of createReadyNotices(projectDir, sweepAbandonedLeases(store))) {
    onNotice(notice)
  }

  return undefined
}

/**
 * Ticks until the signal aborts. One tick runs to its end before the next wait starts, so two
 * ticks never overlap. A tick that fails is reported and does not stop the daemon. The wait is
 * cut into short sleeps, so a stop is seen within one of them and not after a whole tick
 * interval. A project has one daemon: when another one holds the lock, this one ticks not at
 * all and answers with the one that does. Runs go on between ticks. When the daemon stops, it
 * cancels them and waits until each one is closed.
 */
export const runDaemon = async ({
  onNotice,
  projectDir,
  signal,
}: RunDaemonInput): Promise<RunDaemonResult> => {
  const { board, tickInterval } = await loadDaemonSettings(projectDir)
  const store = await openStore(projectDir)
  const { pid } = process
  const ttl = tickInterval + msLockGrace
  const currentRuns: CurrentRuns = new Map()
  const runController = new AbortController()
  let previousOutcome: TickOutcome = {}
  let nextTickAt = Date.now()

  try {
    const runningDaemon = await bootstrapDaemon(store, { onNotice, pid, projectDir, ttl })

    if (runningDaemon) {
      return { daemon: runningDaemon, state: RunDaemonState.AlreadyRunning }
    }

    while (!signal.aborted) {
      if (Date.now() >= nextTickAt) {
        const now = Date.now()

        previousOutcome = await runTickAndCaptureOutcome(
          store,
          {
            board,
            currentRuns,
            now,
            onRunClosed: run => onNotice(createRunClosedNotice(run)),
            onRunError: (error, ticket) => onNotice(createRunErrorNotice(error, ticket)),
            pid,
            projectDir,
            signal: runController.signal,
            ttl,
          },
          onNotice,
          previousOutcome
        )
        nextTickAt = Date.now() + tickInterval
      }

      // The sleep ends nothing: it paces the loop. A stop is seen when the loop comes back to
      // its condition, so a short sleep makes the stop fast and a tick still waits for nextTickAt.
      await Bun.sleep(msWakeInterval)
    }

    return { state: RunDaemonState.Stopped }
  } finally {
    runController.abort()
    await Promise.allSettled(currentRuns.values().map(({ promise }) => promise))
    releaseDaemonOrWarn(store, pid, onNotice)
    closeStore(store)
  }
}
