import type { Run } from '../../../db'
import type { StageAgentFailure } from '../../definition'

export const RunStartProblem = {
  ConfigUnreadable: 'config-unreadable',
  LeaseLost: 'lease-lost',
  NoDefinition: 'no-definition',
  StageAgentUnavailable: 'stage-agent-unavailable',
  TicketUnknown: 'ticket-unknown',
} as const

export type RunStartProblem = (typeof RunStartProblem)[keyof typeof RunStartProblem]

export interface ConfigUnreadableFailure {
  problem: typeof RunStartProblem.ConfigUnreadable
}

export interface LeaseLostFailure {
  problem: typeof RunStartProblem.LeaseLost
  runId: Run['id']
}

export interface NoDefinitionFailure {
  problem: typeof RunStartProblem.NoDefinition
}

export interface StageAgentUnavailableFailure {
  problem: typeof RunStartProblem.StageAgentUnavailable
  stageAgent: StageAgentFailure
  stageId: Run['stageId']
}

export interface TicketUnknownFailure {
  problem: typeof RunStartProblem.TicketUnknown
  ticketId: Run['ticketId']
}

export type RunStartFailure =
  | ConfigUnreadableFailure
  | LeaseLostFailure
  | NoDefinitionFailure
  | StageAgentUnavailableFailure
  | TicketUnknownFailure
