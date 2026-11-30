import type { Ticket } from '../../../db'
import { RunOutcome, TicketStatus } from '../../../db'
import { isSameFailure } from '../../run'
import type {
  DispatchState as DispatchStateValue,
  JudgeDispatchInput,
} from './dispatch-service.types'
import { DispatchState } from './dispatch-service.types'

const heldStatuses: ReadonlySet<Ticket['status']> = new Set([
  TicketStatus.AwaitingHuman,
  TicketStatus.BlockedExternal,
  TicketStatus.HandedOff,
])

const isRepeatedFailure = (
  { failureCount }: Pick<Ticket, 'failureCount'>,
  latestRuns: JudgeDispatchInput['latestRuns']
) => {
  const [lastRun, runBefore] = latestRuns

  // The count says the latest runs all came after the last reset by a person.
  return (
    failureCount >= latestRuns.length &&
    lastRun?.outcome === RunOutcome.Failed &&
    runBefore?.outcome === RunOutcome.Failed &&
    isSameFailure(lastRun, runBefore)
  )
}

/**
 * Whether the agent of a stage may start on a ticket that stands in it. A ticket that a run holds,
 * or that waits for a person, is left alone. A ticket whose last run failed starts again until it
 * has failed as often as the policy allows in a row, or its last two runs failed the same way: it
 * is stalling then, which the dispatch writes down as stalled, and a person has to look at it.
 */
export const judgeDispatch = ({
  latestRuns,
  lease,
  maxFailures,
  ticket,
}: JudgeDispatchInput): DispatchStateValue => {
  if (lease) {
    return DispatchState.Leased
  }

  if (ticket.status === TicketStatus.Stalled) {
    return DispatchState.Stalled
  }

  if (heldStatuses.has(ticket.status)) {
    return DispatchState.Held
  }

  if (
    ticket.status === TicketStatus.Errored &&
    (ticket.failureCount >= maxFailures || isRepeatedFailure(ticket, latestRuns))
  ) {
    return DispatchState.Stalling
  }

  return DispatchState.Ready
}

/**
 * What the agent is asked to do besides its instructions. The agent file says how to work; this
 * says on which ticket.
 */
export const createRunPrompt = ({ externalId, stageId }: Pick<Ticket, 'externalId' | 'stageId'>) =>
  `Work on ticket ${externalId}, which stands in the stage "${stageId}".`
