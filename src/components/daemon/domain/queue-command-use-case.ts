import type { Store, Ticket } from '../../../db'
import { CommandVerb, closeStore, TicketStatus } from '../../../db'
import { createId } from '../../../shared/utils'
import { hasStageAgent, inspectStore, loadDefinition } from '../../definition'
import { findLeaseByTicketId } from '../../run'
import { findTicketByExternalId } from '../../ticket'
import { createCommand, findDaemonWithLock } from '../data-access'
import { DaemonUnavailableError } from './daemon.errors'
import { DaemonProblem } from './daemon.types'
import { openStore } from './open-store-use-case'
import { CommandQueueError } from './queue.errors'
import { QueueProblem } from './queue.types'
import type { QueueCommandInput, QueueCommandResult } from './queue-command-use-case.types'

/**
 * Throws when the ticket cannot take the command: a `run` for a stage without an agent or, while a
 * daemon runs, for a ticket a run works on; a `cancel` for a ticket no run works on. The daemon
 * refuses the same cases at its turn, but a person sees it now and nothing is queued. A daemon that
 * is down sweeps what its runs left when it starts, so then a `run` waits for it. The stage is read
 * from the stored definition, which the daemon refreshes from the files at its turn.
 */
const ensureCommandIsAllowed = (
  store: Store,
  ticket: Ticket,
  { daemon, verb }: Pick<QueueCommandResult, 'daemon'> & Pick<QueueCommandInput, 'verb'>
) => {
  const isRunWorking =
    ticket.status === TicketStatus.Working || !!findLeaseByTicketId(store, ticket.id)

  if (verb === CommandVerb.Cancel) {
    // A cancel acts on a run of the daemon; without one there is nothing it could do, now or later.
    if (!daemon) {
      throw new CommandQueueError({ problem: QueueProblem.NoDaemon, verb })
    }

    if (!isRunWorking) {
      throw new CommandQueueError({ problem: QueueProblem.NoRun })
    }

    return
  }

  if (daemon && isRunWorking) {
    throw new CommandQueueError({ problem: QueueProblem.RunInProgress })
  }

  const definition = loadDefinition(store)

  if (!definition) {
    throw new DaemonUnavailableError({ problem: DaemonProblem.NoDefinition })
  }

  if (!hasStageAgent(definition.config, ticket.stageId)) {
    throw new CommandQueueError({ problem: QueueProblem.NoAgent, stageId: ticket.stageId })
  }
}

/**
 * Writes a command for a ticket into the store, where the daemon takes it on its next tick. The
 * command line never touches a run itself: a daemon that is down takes the command when it starts.
 * A `cancel` needs a daemon that runs; a `run` waits for one. The ticket is looked up by the id
 * it has on the board, in any case. A command the ticket cannot take now is refused here instead of
 * queued: a `run` for a ticket whose stage has no agent or a run works on, a `cancel` for one no run
 * works on.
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

    const daemon = findDaemonWithLock(store, now)

    ensureCommandIsAllowed(store, ticket, { daemon, verb })

    const command = createCommand(store, {
      createdAt: now,
      id: createId(),
      ticketId: ticket.id,
      verb,
    })

    return { command, daemon, ticket }
  } finally {
    closeStore(store)
  }
}
