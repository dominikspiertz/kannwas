import { log } from '@clack/prompts'
import { CommandVerb } from '../../../../db'
import { queueCommand } from '../../domain/queue-command-use-case'
import type { TicketCommandInput } from './ticket-command.types'

export const runCommand = async ({ ticketExternalId, projectDir }: TicketCommandInput) => {
  const { daemon } = await queueCommand({
    now: Date.now(),
    projectDir,
    ticketExternalId,
    verb: CommandVerb.Run,
  })

  log.success(
    daemon
      ? `Asked the daemon (pid ${daemon.pid}) to run ${ticketExternalId}. It starts within a tick, when a run is free.`
      : `Queued a run of ${ticketExternalId}. No daemon runs: it starts when "kannwas up" does.`
  )
}
