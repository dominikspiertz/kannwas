import type { Command, Daemon } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import type { Ticket } from '../../ticket'
import type { TicketCommandVerb } from './command.types'

export interface QueueCommandInput {
  ticketExternalId: Ticket['externalId']
  now: number
  projectDir: FilePath
  verb: TicketCommandVerb
}

export interface QueueCommandResult {
  command: Command
  ticket: Ticket
  /**
   * The daemon that will take the command, when one holds the lock. Without one the command waits
   * in the store until "kannwas up" starts.
   */
  daemon?: Daemon
}
