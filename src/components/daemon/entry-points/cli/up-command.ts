import { log } from '@clack/prompts'
import { runDaemon } from '../../domain/run-daemon-use-case'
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

  for (const signalName of stopSignals) {
    process.once(signalName, stopDaemon)
  }

  try {
    await runDaemon({ onReady, projectDir, signal: controller.signal })
  } finally {
    for (const signalName of stopSignals) {
      process.off(signalName, stopDaemon)
    }
  }

  log.success(`Stopped watching the board of ${projectDir}.`)

  return UpExitCode.Success
}
