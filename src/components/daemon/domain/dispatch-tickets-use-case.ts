import type { Run, Store, Ticket } from '../../../db'
import { RunStopReason, TicketStatus } from '../../../db'
import { convertToError } from '../../../shared/utils'
import type { FoundStageAgent } from '../../definition'
import { findStageAgent, StageAgentState } from '../../definition'
import type { StartRunResult } from '../../run'
import { findLatestFailedRunPairByTicketIdAndStageId, findLeases, startRun } from '../../run'
import { findTicketsByStageIds, updateTicket, updateTicketInStage } from '../../ticket'
import { createCancelComment, defaultAuthor } from './board-comment-service'
import { createRunPrompt, judgeDispatch } from './dispatch-service'
import type { JudgeDispatchInput } from './dispatch-service.types'
import { DispatchState } from './dispatch-service.types'
import type {
  DispatchTicketsInput,
  DispatchTicketsResult,
  WatchRunInput,
} from './dispatch-tickets-use-case.types'
import { routeTicketOnBoard } from './route-ticket-on-board-use-case'

const holdTicket = (store: Store, { id }: Ticket, { stageId }: Run) =>
  updateTicketInStage(store, id, stageId, {
    status: TicketStatus.AwaitingHuman,
    updatedAt: Date.now(),
  })

const watchRun = async (
  store: Store,
  { ticket, ...watchInput }: WatchRunInput,
  execution: StartRunResult['execution']
) => {
  const { board, cancel, cancelSignal, currentRuns, onRunClosed, onRunError, projectDir } =
    watchInput

  try {
    const { run } = await execution

    // A run a person cancelled leaves the ticket with them, and the board says so. A cancel that
    // came too late to stop the turn left a verdict, which stands. A run the daemon's stop cancelled
    // is not held: the next daemon starts it again.
    const wasCancelledByPerson = cancelSignal.aborted && run.stopReason === RunStopReason.Cancelled
    const heldTicket = wasCancelledByPerson ? holdTicket(store, ticket, run) : undefined

    onRunClosed(run)

    if (heldTicket) {
      await board.updateTicket(projectDir, {
        author: defaultAuthor,
        comment: createCancelComment(run),
        id: ticket.externalId,
      })
    }
  } catch (error) {
    onRunError(convertToError(error), ticket)
  } finally {
    // A tick between the end of the run and here may have started the next run of the ticket.
    if (currentRuns.get(ticket.id)?.cancel === cancel) {
      currentRuns.delete(ticket.id)
    }
  }
}

// The run is not awaited: its lease is written by now, and it goes on in the current runs. A run that
// cannot be written throws here, before the ticket counts as started.
const startTicketRun = (
  store: Store,
  ticket: Ticket,
  stageAgent: FoundStageAgent,
  {
    board,
    config,
    currentRuns,
    definition,
    pid,
    projectDir,
    signal,
    ...callbacks
  }: DispatchTicketsInput
) => {
  const cancelController = new AbortController()
  const { execution } = startRun(store, {
    config,
    definition,
    onJudgment: async judgedRun => await routeTicketOnBoard({ ...judgedRun, board, projectDir }),
    pid,
    projectDir,
    prompt: createRunPrompt(ticket),
    signal: AbortSignal.any([signal, cancelController.signal]),
    stageAgent,
    ticket,
  })

  const cancel = () => cancelController.abort()

  currentRuns.set(ticket.id, {
    cancel,
    promise: watchRun(
      store,
      {
        ...callbacks,
        board,
        cancel,
        cancelSignal: cancelController.signal,
        currentRuns,
        projectDir,
        ticket,
      },
      execution
    ),
  })
}

/**
 * Starts the agent of every ticket that stands in a stage with one and may run, up to the number of
 * runs the policy allows at once. A run is not awaited: it is put in the current runs and goes on while
 * the tick ends, so a long run never holds up the next tick. The lease of a run is written before
 * this returns, so the same ticket cannot start twice. A run that cannot be written, such as in a
 * store of an older schema, throws, so the tick fails and no ticket is told as started.
 */
export const dispatchTickets = (
  store: Store,
  input: DispatchTicketsInput
): DispatchTicketsResult => {
  const { config, currentRuns, definition, now } = input
  const stageIds = config.stages.filter(({ agent }) => agent).map(({ id }) => id)
  const dispatchTicketsResult: DispatchTicketsResult = { stalledTickets: [], startedTickets: [] }

  if (stageIds.length === 0) {
    return dispatchTicketsResult
  }

  const leases = new Map(findLeases(store).map(lease => [lease.ticketId, lease]))

  // Once per stage, not per ticket: each lookup parses the agent files of the definition.
  const stageAgents = new Map(
    stageIds.map(stageId => [stageId, findStageAgent({ ...definition, config }, stageId)])
  )

  for (const ticket of findTicketsByStageIds(store, stageIds)) {
    // The runs only matter to a ticket that failed, so the others cost no query.
    const latestRuns: JudgeDispatchInput['latestRuns'] =
      ticket.status === TicketStatus.Errored
        ? findLatestFailedRunPairByTicketIdAndStageId(store, ticket.id, ticket.stageId)
        : [undefined, undefined]

    const dispatchState = judgeDispatch({
      latestRuns,
      lease: leases.get(ticket.id),
      maxFailures: config.policy.runs.maxFailures,
      ticket,
    })

    if (dispatchState === DispatchState.Stalling) {
      dispatchTicketsResult.stalledTickets.push(
        updateTicket(store, ticket.id, { status: TicketStatus.Stalled })
      )
    }

    const stageAgent = stageAgents.get(ticket.stageId)

    // At capacity a ready ticket waits, and the loop goes on: a later ticket may still have to be
    // stalled, which has nothing to do with how many runs are live.
    if (
      dispatchState === DispatchState.Ready &&
      stageAgent?.state === StageAgentState.Found &&
      // A run that ended while the tick read the board may have moved the ticket after that read.
      ticket.updatedAt <= now &&
      currentRuns.size < config.policy.runs.maxConcurrent
    ) {
      startTicketRun(store, ticket, stageAgent, input)
      dispatchTicketsResult.startedTickets.push(ticket)
    }
  }

  return dispatchTicketsResult
}
