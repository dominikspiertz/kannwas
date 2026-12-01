import type { Ticket } from '../../../db'
import type { DispatchState } from './dispatch-service.types'

export interface DescribeConditionInput {
  dispatchState: DispatchState
  hasStageAgent: boolean
  isDaemonRunning: boolean
  ticket: Pick<Ticket, 'externalId' | 'failureCount' | 'stageId'>
}
