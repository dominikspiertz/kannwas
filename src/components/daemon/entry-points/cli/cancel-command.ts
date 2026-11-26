import { log } from '@clack/prompts'
import { CommandVerb } from '../../../../db'
import { queueCommand } from '../../domain/queue-command-use-case'
import type { TicketCommandInput } from './ticket-command.types'

export const runCancelCommand = async ({ externalId, projectDir }: TicketCommandInput) => {
  await queueCommand({ externalId, now: Date.now(), projectDir, verb: CommandVerb.Cancel })

  log.success(`Asked the daemon to cancel the run on ${externalId}.`)
}
