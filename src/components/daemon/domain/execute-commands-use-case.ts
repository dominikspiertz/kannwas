import type { Store } from '../../../db'
import { CommandVerb, TicketStatus } from '../../../db'
import { hasStageAgent } from '../../definition'
import { findLeaseByTicketId } from '../../run'
import { findTicketById, updateTicket } from '../../ticket'
import { dequeueNextCommand, recordCommandError } from '../data-access'
import type {
  ExecuteCommandInput,
  ExecuteCommandsInput,
  ExecuteCommandsResult,
  ExecutedCommand,
  ExecuteTicketCommandInput,
  RefusedCommand,
} from './execute-commands-use-case.types'
import { describeNoAgent, describeNoRun, describeRunInProgress } from './ticket-condition-service'

const refuse = (
  store: Store,
  { command, ticket }: Pick<RefusedCommand, 'command' | 'ticket'>,
  error: string
): RefusedCommand => {
  recordCommandError(store, command.id, error)

  return { command, error, ticket }
}

// A run starts on the dispatch that follows in the same tick: it only has to find the ticket free.
// That is also how it clears a stall, an error or a hold, and the failures and reworks before it stop
// counting.
const clearTicket = (
  store: Store,
  { command, config, currentRuns, now, ticket }: ExecuteTicketCommandInput
): ExecutedCommand => {
  if (
    currentRuns.has(ticket.id) ||
    ticket.status === TicketStatus.Working ||
    findLeaseByTicketId(store, ticket.id)
  ) {
    return refuse(store, { command, ticket }, describeRunInProgress())
  }

  if (!hasStageAgent(config, ticket.stageId)) {
    return refuse(store, { command, ticket }, `${describeNoAgent(ticket)}.`)
  }

  updateTicket(store, ticket.id, {
    failureCount: 0,
    reworkCount: 0,
    status: TicketStatus.None,
    updatedAt: now,
  })

  return { command, ticket }
}

const cancelTicket = (
  store: Store,
  { command, currentRuns, ticket }: ExecuteTicketCommandInput
): ExecutedCommand => {
  const currentRun = currentRuns.get(ticket.id)

  if (!currentRun) {
    return refuse(store, { command, ticket }, describeNoRun())
  }

  currentRun.cancel()

  return { command, ticket }
}

const executeTicketCommand = (store: Store, { command, ...input }: ExecuteCommandInput) => {
  const ticket = command.ticketId ? findTicketById(store, command.ticketId) : undefined

  if (!ticket) {
    return refuse(store, { command, ticket }, 'It names no ticket the store knows.')
  }

  return command.verb === CommandVerb.Run
    ? clearTicket(store, { ...input, command, ticket })
    : cancelTicket(store, { ...input, command, ticket })
}

const executeCommand = (store: Store, { command, ...input }: ExecuteCommandInput) => {
  switch (command.verb) {
    case CommandVerb.Run:
    case CommandVerb.Cancel:
      return executeTicketCommand(store, { ...input, command })
    case CommandVerb.OpenBoard:
    case CommandVerb.Poke:
    case CommandVerb.Refresh:
    case CommandVerb.Shutdown:
      return refuse(store, { command }, `The daemon does not take "${command.verb}" yet.`)
    default:
      return command.verb satisfies never
  }
}

/**
 * Takes every command that waits in the store, oldest first, and does what it asks: a `run` frees
 * the ticket for the dispatch that follows in the same tick, a `cancel` stops the run of the
 * ticket. A command that cannot be done is marked with the reason and is not tried again.
 */
export const executeCommands = (store: Store, input: ExecuteCommandsInput) => {
  const executeCommandsResult: ExecuteCommandsResult = []

  let command = dequeueNextCommand(store, input.now)

  while (command) {
    executeCommandsResult.push(executeCommand(store, { ...input, command }))
    command = dequeueNextCommand(store, input.now)
  }

  return executeCommandsResult
}
