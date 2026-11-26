import type { Ticket } from '../../../db'
import type { TicketCommandVerb } from './command.types'

export const QueueProblem = {
  NoDaemon: 'no-daemon',
  UnknownTicket: 'unknown-ticket',
} as const

export type QueueProblem = (typeof QueueProblem)[keyof typeof QueueProblem]

export interface NoDaemonQueue {
  problem: typeof QueueProblem.NoDaemon
  verb: TicketCommandVerb
}

export interface UnknownTicketQueue {
  ticketExternalId: Ticket['externalId']
  problem: typeof QueueProblem.UnknownTicket
}

export type UnavailableQueue = NoDaemonQueue | UnknownTicketQueue
