import { log } from '@clack/prompts'
import { runDaemon } from '../../domain/run-daemon-use-case'
import type { RunDaemonResult } from '../../domain/run-daemon-use-case.types'
import { RunDaemonState } from '../../domain/run-daemon-use-case.types'
import type { RunUpCommandInput } from './up-command.types'
import { UpExitCode } from './up-command.types'

const stopSignals = ['SIGINT', 'SIGTERM'] as const

export const runUpCommand = async ({ projectDir }: RunUpCommandInput) => {
  const controller = new AbortController()

  const stopDaemon = (signalName: NodeJS.Signals) => {
    log.info(`Received ${signalName}. Finishing the current tick, then stopping.`)
    controller.abort()
  }

  const onReady = () => log.info(`Watching the board of ${projectDir}. Press Ctrl-C to stop.`)

  const onTickError = (error: Error) =>
    log.error(`A tick failed: ${error.message} The daemon keeps running and ticks again.`)

  for (const signalName of stopSignals) {
    process.once(signalName, stopDaemon)
  }

  let runDaemonResult: RunDaemonResult

  try {
    runDaemonResult = await runDaemon({
      onReady,
      onTickError,
      projectDir,
      signal: controller.signal,
    })
  } finally {
    for (const signalName of stopSignals) {
      process.off(signalName, stopDaemon)
    }
  }

  if (runDaemonResult.state === RunDaemonState.AlreadyRunning) {
    const { lastHeartbeat, pid, startedAt } = runDaemonResult.daemon

    log.info(
      `Already running for ${projectDir}: pid ${pid}, started ${new Date(startedAt).toISOString()}, last tick ${new Date(lastHeartbeat).toISOString()}.`
    )

    return UpExitCode.Success
  }

  log.success(`Stopped watching the board of ${projectDir}.`)

  return UpExitCode.Success
}
