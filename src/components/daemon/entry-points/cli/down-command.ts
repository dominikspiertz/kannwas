import { log } from '@clack/prompts'
import { stopDaemon } from '../../domain/stop-daemon-use-case'
import { StopDaemonState } from '../../domain/stop-daemon-use-case.types'
import type { DownCommandInput } from './down-command.types'

export const downCommand = async ({ projectDir }: DownCommandInput) => {
  const stopDaemonResult = await stopDaemon({ projectDir })

  switch (stopDaemonResult.state) {
    case StopDaemonState.NotRunning:
      log.info(`No daemon runs for ${projectDir}.`)
      break
    case StopDaemonState.Removed:
      log.info(
        `No daemon runs for ${projectDir}. Removed the lock of pid ${stopDaemonResult.daemon.pid}, which was stale.`
      )
      break
    case StopDaemonState.Stopped:
      log.success(`Stopped the daemon of ${projectDir} (pid ${stopDaemonResult.daemon.pid}).`)
      break
    default:
      return stopDaemonResult satisfies never
  }
}
