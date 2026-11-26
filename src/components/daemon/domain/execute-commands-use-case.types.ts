import type { Command, Ticket } from '../../../db'
import type { ResolvedConfig } from '../../definition'
import type { CurrentRuns } from './dispatch-tickets-use-case.types'

export interface ExecuteCommandsInput {
  config: ResolvedConfig
  currentRuns: CurrentRuns
  now: number
}

export interface ExecuteCommandInput extends ExecuteCommandsInput {
  command: Command
}

export interface ExecuteTicketCommandInput extends ExecuteCommandInput {
  ticket: Ticket
}

export interface AcceptedCommand {
  command: Command
  error?: undefined
  ticket: Ticket
}

export interface RefusedCommand {
  command: Command
  /**
   * Why the daemon did not do what the command asked. It is also stored on the command.
   */
  error: string
  /**
   * The ticket the command names; none when it names no ticket or one the store does not know.
   */
  ticket?: Ticket
}

export type ExecutedCommand = AcceptedCommand | RefusedCommand

export type ExecuteCommandsResult = ExecutedCommand[]
