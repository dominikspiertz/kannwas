import { AppError } from '../../../shared/errors'
import { appCommandName } from '../../../shared/utils'
import type { StoppedDaemonFailure } from './daemon.types'
import { DaemonStopProblem } from './daemon.types'

export class DaemonStopError extends AppError {
  readonly stoppedDaemonFailure: StoppedDaemonFailure

  static describe({ daemon, problem }: StoppedDaemonFailure) {
    switch (problem) {
      case DaemonStopProblem.Denied:
        return `The daemon (pid ${daemon.pid}) belongs to another user, so "${appCommandName} down" may not stop it.`
      case DaemonStopProblem.Timeout:
        return `The daemon (pid ${daemon.pid}) did not stop before its lock ran out. It may be stuck in a tick: stop process ${daemon.pid} yourself.`
      default:
        return problem satisfies never
    }
  }

  constructor(stoppedDaemonFailure: StoppedDaemonFailure) {
    super('daemon-stop', DaemonStopError.describe(stoppedDaemonFailure))
    this.stoppedDaemonFailure = stoppedDaemonFailure
  }
}
