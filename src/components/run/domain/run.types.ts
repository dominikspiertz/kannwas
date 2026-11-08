import type { Run } from '../../../db'
import type { StageAgentFailure } from '../../definition'

export const RunStartProblem = {
  Interrupted: 'interrupted',
  LeaseLost: 'lease-lost',
  StageAgentUnavailable: 'stage-agent-unavailable',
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

export interface InterruptedFailure {
  problem: typeof RunStartProblem.Interrupted
  runId: Run['id']
}

export type RunStartFailure = InterruptedFailure | LeaseLostFailure | StageAgentUnavailableFailure
