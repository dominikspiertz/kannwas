import { CommandVerb, closeStore } from '../../../db'
import { createId } from '../../../shared/utils'
import { inspectStore } from '../../definition'
import { findTicketByExternalId } from '../../ticket'
import { createCommand, findDaemon } from '../data-access'
import { openStore } from './open-store-use-case'
import { CommandQueueError } from './queue.errors'
import { QueueProblem } from './queue.types'
import type { QueueCommandInput, QueueCommandResult } from './queue-command-use-case.types'

/**
 * Writes a command for a ticket into the store, where the daemon takes it on its next tick. The
 * command line never touches a run itself: a daemon that is down takes the command when it starts.
 * A `cancel` needs a daemon that runs; a `run` waits for one. The ticket is looked up by the id
 * its card has on the board.
 */
export const queueCommand = async ({
  ticketExternalId,
  now,
  projectDir,
  verb,
}: QueueCommandInput): Promise<QueueCommandResult> => {
  const store = openStore(projectDir, await inspectStore(projectDir))

  try {
    const ticket = findTicketByExternalId(store, ticketExternalId)

    if (!ticket) {
      throw new CommandQueueError({ problem: QueueProblem.UnknownTicket, ticketExternalId })
    }

    const holder = findDaemon(store)
    const daemon = holder && holder.expiresAt > now ? holder : undefined

    // A cancel acts on a run of the daemon; without one there is nothing it could do, now or later.
    if (!daemon && verb === CommandVerb.Cancel) {
      throw new CommandQueueError({ problem: QueueProblem.NoDaemon, verb })
    }

    const command = createCommand(store, {
      createdAt: now,
      id: createId(),
      ticketId: ticket.id,
      verb,
    })

    return { command, daemon }
  } finally {
    closeStore(store)
  }
}
