import type { Ticket } from '../../../db'
import { appCommandName, appName } from '../../../shared/utils'
import { StageAgentState } from '../../definition'
import { DispatchState } from './dispatch-service.types'
import type { DescribeConditionInput } from './ticket-condition-service.types'

const describeNoStart = (
  stageAgent: DescribeConditionInput['stageAgent'],
  ticket: Pick<Ticket, 'stageId'>
) =>
  stageAgent.state === StageAgentState.AgentFileMissing
    ? `The current definition holds no agent file for "${stageAgent.agentId}" that this version of ${appName} can read, so nothing runs on it until a new definition is adopted.`
    : `${describeNoAgent(ticket)}, so nothing runs on it until it moves on the board to a stage with one.`

const describeFailures = ({ failureCount }: Pick<Ticket, 'failureCount'>) =>
  `it failed ${failureCount} ${failureCount === 1 ? 'run' : 'runs'} in a row`

/**
 * Why a stalled ticket waits, for every place that tells it.
 */
export const describeStall = (ticket: Pick<Ticket, 'failureCount'>) =>
  `${describeFailures(ticket)}. Nothing runs on it until a person clears it`

/**
 * When the agent starts on a ticket that may run, for every place that tells it.
 */
export const describeNextStart = (isDaemonRunning: boolean) =>
  isDaemonRunning
    ? 'It starts within a tick, when a run is free.'
    : `No daemon runs: it starts when "${appCommandName} up" does.`

export const describeRunInProgress = () => 'A run works on it already.'

export const describeNoRun = () => 'No run works on it.'

export const describeNoAgent = ({ stageId }: Pick<Ticket, 'stageId'>) =>
  `The stage "${stageId}" has no agent`

/**
 * Why a ticket stands where it is, in a sentence or two: what its dispatch state means and what
 * happens next, which depends on whether a daemon runs and whether its stage has an agent.
 */
export const describeCondition = ({
  dispatchState,
  isDaemonRunning,
  stageAgent,
  ticket,
}: DescribeConditionInput) => {
  const hasStageAgent = stageAgent.state === StageAgentState.Found
  const noAgent = describeNoStart(stageAgent, ticket)

  const restart = `"${appCommandName} run ${ticket.externalId}" starts the agent of its stage again.`

  const nextTick = isDaemonRunning ? 'on the next tick' : `when "${appCommandName} up" starts`

  switch (dispatchState) {
    case DispatchState.Leased:
      return isDaemonRunning
        ? 'A run works on it.'
        : `A run holds it, but no daemon runs: that run closes as stranded when "${appCommandName} up" starts.`
    // in a stage without an agent, clearing the ticket alone starts nothing
    case DispatchState.Stalled:
      return hasStageAgent
        ? `Stalled: ${describeStall(ticket)}. ${restart}`
        : `Stalled: ${describeFailures(ticket)}. ${noAgent}`
    case DispatchState.Held:
      return hasStageAgent
        ? `Held: nothing runs on it until a person clears it. ${restart}`
        : `Held: it waits for a person. ${noAgent}`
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
