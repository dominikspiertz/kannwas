import type { Ticket } from '../../../db'
import type { FoundStageAgent, StageAgentFailure } from '../../definition'
import type { DispatchState } from './dispatch-service.types'

export interface DescribeConditionInput {
  dispatchState: DispatchState
  isDaemonRunning: boolean
  stageAgent: Pick<FoundStageAgent, 'state'> | StageAgentFailure
  ticket: Pick<Ticket, 'externalId' | 'failureCount' | 'stageId'>
}
