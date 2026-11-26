import { AppError } from '../../../shared/errors'
import type { UnavailableQueue } from './queue.types'
import { QueueProblem } from './queue.types'

export class CommandQueueError extends AppError {
  readonly unavailableQueue: UnavailableQueue

  static describe(unavailableQueue: UnavailableQueue) {
    switch (unavailableQueue.problem) {
      case QueueProblem.NoDaemon:
        return `No daemon runs for this project, so no run works on a ticket. Nothing to ${unavailableQueue.verb}.`
      case QueueProblem.UnknownTicket:
        return `Kannwas knows no ticket ${unavailableQueue.ticketExternalId}. It knows a ticket once the daemon has seen its card on the board.`
      default:
        return unavailableQueue satisfies never
    }
  }

  constructor(unavailableQueue: UnavailableQueue) {
    super('command-queue', CommandQueueError.describe(unavailableQueue))
    this.unavailableQueue = unavailableQueue
  }
}
