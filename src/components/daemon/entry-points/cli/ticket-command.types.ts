import type { QueueCommandInput } from '../../domain/queue-command-use-case.types'

export type TicketCommandInput = Omit<QueueCommandInput, 'now' | 'verb'>
