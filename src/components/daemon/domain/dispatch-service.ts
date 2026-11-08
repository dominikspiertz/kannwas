import type { Run, Ticket } from '../../../db'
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

const isRepeatedFailure = (latestRuns: Run[]) => {
  const [lastRun, runBefore] = latestRuns

  return (
    lastRun?.outcome === RunOutcome.Failed &&
    runBefore?.outcome === RunOutcome.Failed &&
    isSameFailure(lastRun, runBefore)
  )
}

/**
 * Whether the agent of a stage may start on a ticket that stands in it. A ticket that a run holds,
 * or that waits for a person, is left alone. A ticket whose last run failed starts again once; when
 * the run before failed the same way it is stalling, which the dispatch writes down as stalled: a
 * person has to look at it.
 */
export const judgeDispatch = ({
  latestRuns,
  lease,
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

  if (ticket.status === TicketStatus.Errored && isRepeatedFailure(latestRuns)) {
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
