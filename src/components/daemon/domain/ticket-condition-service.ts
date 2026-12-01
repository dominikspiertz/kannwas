import type { Ticket } from '../../../db'
import { DispatchState } from './dispatch-service.types'
import type { DescribeConditionInput } from './ticket-condition-service.types'

/**
 * Why a stalled ticket waits, for every place that tells it.
 */
export const describeStall = ({ failureCount }: Pick<Ticket, 'failureCount'>) =>
  `it failed ${failureCount} ${failureCount === 1 ? 'run' : 'runs'} in a row. Nothing runs on it until a person clears it`

/**
 * When the agent starts on a ticket that may run, for every place that tells it.
 */
export const describeNextStart = (isDaemonRunning: boolean) =>
  isDaemonRunning
    ? 'It starts within a tick, when a run is free.'
    : 'No daemon runs: it starts when "kannwas up" does.'

export const describeNoAgent = ({ stageId }: Pick<Ticket, 'stageId'>) =>
  `The stage "${stageId}" has no agent`

/**
 * Why a ticket stands where it is, in a sentence or two: what its dispatch state means and what
 * happens next, which depends on whether a daemon runs and whether its stage has an agent.
 */
export const describeCondition = ({
  dispatchState,
  hasStageAgent,
  isDaemonRunning,
  ticket,
}: DescribeConditionInput) => {
  const noAgent = `${describeNoAgent(ticket)}, so nothing runs on it until it moves on the board to a stage with one.`

  const clearing = hasStageAgent
    ? `"kannwas run ${ticket.externalId}" starts the agent of its stage again.`
    : noAgent

  const nextTick = isDaemonRunning ? 'on the next tick' : 'when "kannwas up" starts'

  switch (dispatchState) {
    case DispatchState.Leased:
      return isDaemonRunning
        ? 'A run works on it.'
        : 'A run holds it, but no daemon runs: that run closes as stranded when "kannwas up" starts.'
    case DispatchState.Stalled:
      return `Stalled: ${describeStall(ticket)}. ${clearing}`
    case DispatchState.Held:
      return `Held: nothing runs on it until a person clears it. ${clearing}`
    case DispatchState.Stalling:
      return hasStageAgent ? `Its failures stall it ${nextTick}.` : noAgent
    case DispatchState.Ready:
      return hasStageAgent
        ? `Ready for the agent of "${ticket.stageId}". ${describeNextStart(isDaemonRunning)}`
        : noAgent
    default:
      return dispatchState satisfies never
  }
}
