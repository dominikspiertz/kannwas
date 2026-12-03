import { AppError } from '../../../shared/errors'
import { appCommandName, appName } from '../../../shared/utils'
import type { UnavailableDaemon } from './daemon.types'
import { DaemonProblem } from './daemon.types'

export class DaemonUnavailableError extends AppError {
  readonly unavailableDaemon: UnavailableDaemon

  static describe(unavailableDaemon: UnavailableDaemon) {
    switch (unavailableDaemon.problem) {
      case DaemonProblem.LockLost:
        return `Another "${appCommandName} up" took over the lock of this project while this one was not renewing it. This one stops.`
      case DaemonProblem.NoDefinition:
        return `The store holds no definition that this version can read. Run "${appCommandName} init" again, or restore the store from a backup.`
      case DaemonProblem.StoreLocked:
        return `Another process holds the store (${unavailableDaemon.storeLocation}). If another "${appCommandName} up" runs for this project, stop it first.`
      case DaemonProblem.StoreMissing:
        return `There is no store at ${unavailableDaemon.storeLocation}. Restore it from a backup, or move the config aside and run "${appCommandName} init" again.`
      case DaemonProblem.StoreUnusable:
        return `${appName} cannot use its store (${unavailableDaemon.storeLocation}): ${unavailableDaemon.cause.message}. The file may be damaged or belong to another version of ${appName}.`
      default:
        return unavailableDaemon satisfies never
    }
  }

  constructor(unavailableDaemon: UnavailableDaemon) {
    super('daemon-unavailable', DaemonUnavailableError.describe(unavailableDaemon), {
      cause: 'cause' in unavailableDaemon ? unavailableDaemon.cause : undefined,
    })
    this.unavailableDaemon = unavailableDaemon
  }
}
