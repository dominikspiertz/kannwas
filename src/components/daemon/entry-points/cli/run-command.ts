import { log } from '@clack/prompts'
import { CommandVerb } from '../../../../db'
import { queueCommand } from '../../domain/queue-command-use-case'
import { describeNextStart } from '../../domain/ticket-condition-service'
import type { TicketCommandInput } from './ticket-command.types'

export const runCommand = async ({ ticketExternalId, projectDir }: TicketCommandInput) => {
  const { daemon, ticket } = await queueCommand({
    now: Date.now(),
    projectDir,
    ticketExternalId,
    verb: CommandVerb.Run,
  })

  const request = daemon
    ? `Asked the daemon (pid ${daemon.pid}) to run ${ticket.externalId}.`
    : `Queued a run of ${ticket.externalId}.`

  log.success(`${request} ${describeNextStart(!!daemon)}`)
}
