import type { RunOutcome, Ticket, TicketStatus } from '../../../db'
import type { ResolvedConfig } from '../../definition'
import type { Verdict } from './verdict-schema.types'

export const VerdictKind = {
  Blocked: 'blocked',
  Pass: 'pass',
  Question: 'question',
  Rework: 'rework',
} as const

export type VerdictKind = (typeof VerdictKind)[keyof typeof VerdictKind]

export const VerdictState = {
  Found: 'found',
  Invalid: 'invalid',
  Missing: 'missing',
} as const

export type VerdictState = (typeof VerdictState)[keyof typeof VerdictState]

/**
 * What the daemon makes of the end of a run: how the run closes, what the ticket becomes and where
 * it goes. It is the record of the routing decision, so a jump can be explained and counted. The
 * rework count is the one the ticket has after this run.
 */
export interface VerdictJudgment extends Pick<Ticket, 'reworkCount'> {
  outcome: RunOutcome
  reason: string
  /**
   * Where the ticket goes next. Absent when it stays in its stage.
   */
  stage?: Pick<ResolvedConfig['stages'][number], 'id' | 'label'>
  ticketStatus: TicketStatus
  /**
   * Absent when the agent ended without a usable verdict.
   */
  verdict?: Verdict
}
