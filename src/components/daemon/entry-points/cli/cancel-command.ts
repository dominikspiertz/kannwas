import { log } from '@clack/prompts'
import { CommandVerb } from '../../../../db'
import { queueCommand } from '../../domain/queue-command-use-case'
import type { TicketCommandInput } from './ticket-command.types'

export const cancelCommand = async ({ ticketExternalId, projectDir }: TicketCommandInput) => {
  const { ticket } = await queueCommand({
    now: Date.now(),
    projectDir,
    ticketExternalId,
    verb: CommandVerb.Cancel,
  })

  log.success(`Asked the daemon to cancel the run on ${ticket.externalId}.`)
}
