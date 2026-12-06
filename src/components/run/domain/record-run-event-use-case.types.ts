import type { Event, Run } from '../../../db'
import type { AgentEvent } from '../../harness'
import type { VerdictJudgment } from './verdict.types'

export interface RunEventInput {
  runId: Run['id']
}

export interface CreateRunEventInput extends RunEventInput, Pick<Event, 'kind' | 'payload'> {}

export interface RecordAgentEventInput extends RunEventInput {
  agentEvent: AgentEvent
}

export interface RecordJudgmentInput extends RunEventInput {
  judgment: VerdictJudgment
}
