import type { Run } from '../../../db'

export const RunStartProblem = {
  Interrupted: 'interrupted',
  LeaseLost: 'lease-lost',
} as const

export type RunStartProblem = (typeof RunStartProblem)[keyof typeof RunStartProblem]

export interface LeaseLostFailure {
  problem: typeof RunStartProblem.LeaseLost
  runId: Run['id']
}

export interface InterruptedFailure {
  problem: typeof RunStartProblem.Interrupted
  runId: Run['id']
}

export type RunStartFailure = InterruptedFailure | LeaseLostFailure
