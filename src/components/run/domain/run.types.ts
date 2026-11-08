import type { Run } from '../../../db'
import type { StageAgentFailure } from '../../definition'

export const RunStartProblem = {
  LeaseLost: 'lease-lost',
  StageAgentUnavailable: 'stage-agent-unavailable',
  TimedOut: 'timed-out',
} as const

export type RunStartProblem = (typeof RunStartProblem)[keyof typeof RunStartProblem]

export interface LeaseLostFailure {
  problem: typeof RunStartProblem.LeaseLost
  runId: Run['id']
}

export interface StageAgentUnavailableFailure {
  problem: typeof RunStartProblem.StageAgentUnavailable
  stageAgent: StageAgentFailure
  stageId: Run['stageId']
}

export interface TimedOutFailure {
  problem: typeof RunStartProblem.TimedOut
  runId: Run['id']
}

export type RunStartFailure = LeaseLostFailure | StageAgentUnavailableFailure | TimedOutFailure
