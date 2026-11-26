import type { Store, Ticket } from '../../../db'
import { TicketStatus } from '../../../db'
import { convertToError } from '../../../shared/utils'
import type { StartRunResult } from '../../run'
import { findLatestRunsByTicketIdAndStageId, findLeases, startRun } from '../../run'
import { findTicketsByStageIds, updateTicket } from '../../ticket'
import { createRunPrompt, judgeDispatch } from './dispatch-service'
import { DispatchState } from './dispatch-service.types'
import type { DispatchTicketsInput, DispatchTicketsResult } from './dispatch-tickets-use-case.types'
import { routeTicketOnBoard } from './route-ticket-on-board-use-case'

const failureCount = 2

const watchRun = async (
  ticket: Ticket,
  runPromise: Promise<StartRunResult>,
  {
    currentRuns,
    onRunClosed,
    onRunError,
  }: Pick<DispatchTicketsInput, 'currentRuns' | 'onRunClosed' | 'onRunError'>
) => {
  try {
    const { run } = await runPromise
    onRunClosed(run)
  } catch (error) {
    onRunError(convertToError(error), ticket)
  } finally {
    currentRuns.delete(ticket.id)
  }
}

/**
 * Starts the agent of every ticket that stands in a stage with one and may run, up to the number of
 * runs the policy allows at once. A run is not awaited: it is put in the current runs and goes on while
 * the tick ends, so a long run never holds up the next tick. The lease of a run is written before
 * this returns, so the same ticket cannot start twice.
 */
export const dispatchTickets = (
  store: Store,
  {
    board,
    config,
    definition,
    currentRuns,
    pid,
    projectDir,
    signal,
    ...callbacks
  }: DispatchTicketsInput
): DispatchTicketsResult => {
  const stageIds = config.stages.filter(({ agent }) => agent).map(({ id }) => id)
  const dispatchTicketsResult: DispatchTicketsResult = { stalledTickets: [], startedTickets: [] }

  if (stageIds.length === 0) {
    return dispatchTicketsResult
  }

  const leases = new Map(findLeases(store).map(lease => [lease.ticketId, lease]))

  for (const ticket of findTicketsByStageIds(store, stageIds)) {
    // The runs only matter to a ticket that failed, so the others cost no query.
    const latestRuns =
      ticket.status === TicketStatus.Errored
        ? findLatestRunsByTicketIdAndStageId(store, ticket.id, ticket.stageId, failureCount)
        : []

    const dispatchState = judgeDispatch({ latestRuns, lease: leases.get(ticket.id), ticket })

    if (dispatchState === DispatchState.Stalling) {
      dispatchTicketsResult.stalledTickets.push(
        updateTicket(store, ticket.id, { status: TicketStatus.Stalled })
      )
    }

    // At capacity a ready ticket waits, and the loop goes on: a later ticket may still have to be
    // stalled, which has nothing to do with how many runs are live.
    if (
      dispatchState === DispatchState.Ready &&
      currentRuns.size < config.policy.runs.maxConcurrent
    ) {
      const runPromise = startRun(store, {
        config,
        definition,
        onJudgment: async judgedRun =>
          await routeTicketOnBoard({ ...judgedRun, board, projectDir }),
        pid,
        projectDir,
        prompt: createRunPrompt(ticket),
        signal,
        ticket,
      })

      currentRuns.set(ticket.id, watchRun(ticket, runPromise, { currentRuns, ...callbacks }))
      dispatchTicketsResult.startedTickets.push(ticket)
    }
  }

  return dispatchTicketsResult
}
