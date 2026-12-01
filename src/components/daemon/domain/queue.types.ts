import type { Ticket } from '../../../db'
import type { TicketCommandVerb } from './command.types'

export const QueueProblem = {
  NoAgent: 'no-agent',
  NoDaemon: 'no-daemon',
  NoRun: 'no-run',
  RunInProgress: 'run-in-progress',
  UnknownTicket: 'unknown-ticket',
} as const

export type QueueProblem = (typeof QueueProblem)[keyof typeof QueueProblem]

export interface NoAgentQueue {
  problem: typeof QueueProblem.NoAgent
  stageId: Ticket['stageId']
}

export interface NoRunQueue {
  problem: typeof QueueProblem.NoRun
}

export interface RunInProgressQueue {
  problem: typeof QueueProblem.RunInProgress
}

export interface NoDaemonQueue {
  problem: typeof QueueProblem.NoDaemon
  verb: TicketCommandVerb
}

export interface UnknownTicketQueue {
  ticketExternalId: Ticket['externalId']
  problem: typeof QueueProblem.UnknownTicket
}

export type UnavailableQueue =
  | NoAgentQueue
  | NoDaemonQueue
  | NoRunQueue
  | RunInProgressQueue
  | UnknownTicketQueue
