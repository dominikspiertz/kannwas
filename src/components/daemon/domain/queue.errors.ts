import { AppError } from '../../../shared/errors'
import { appName } from '../../../shared/utils'
import type { UnavailableQueue } from './queue.types'
import { QueueProblem } from './queue.types'
import { describeNoAgent, describeNoRun, describeRunInProgress } from './ticket-condition-service'

export class CommandQueueError extends AppError {
  readonly unavailableQueue: UnavailableQueue

  static describe(unavailableQueue: UnavailableQueue) {
    switch (unavailableQueue.problem) {
      case QueueProblem.NoAgent:
        return `${describeNoAgent(unavailableQueue)}.`
      case QueueProblem.NoRun:
        return describeNoRun()
      case QueueProblem.RunInProgress:
        return describeRunInProgress()
      case QueueProblem.NoDaemon:
        return `No daemon runs for this project, so no run works on a ticket. Nothing to ${unavailableQueue.verb}.`
      case QueueProblem.UnknownTicket:
        return `${appName} knows no ticket ${unavailableQueue.ticketExternalId}. It knows a ticket once the daemon has seen it on the board.`
      default:
        return unavailableQueue satisfies never
    }
  }

  constructor(unavailableQueue: UnavailableQueue) {
    super('command-queue', CommandQueueError.describe(unavailableQueue))
    this.unavailableQueue = unavailableQueue
  }
}
