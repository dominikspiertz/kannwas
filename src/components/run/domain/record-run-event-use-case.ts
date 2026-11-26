import type { Store } from '../../../db'
import { EventKind } from '../../../db'
import { createId } from '../../../shared/utils'
import { countEventsByRunId, createEvent } from '../../event'
import { createEventPayload } from './event-service'
import type {
  CreateRunEventInput,
  RecordAgentEventInput,
  RecordDeniedToolsInput,
  RecordJudgmentInput,
} from './record-run-event-use-case.types'

// Every event of a run takes the next seq, so the order the run reported is the order stored. The
// store is one synchronous connection, so the count and the insert do not interleave.
const createRunEvent = (store: Store, { runId, ...payload }: CreateRunEventInput) => {
  const { eventCount } = countEventsByRunId(store, runId) ?? { eventCount: 0 }

  createEvent(store, { ...payload, at: Date.now(), id: createId(), runId, seq: eventCount })
}

/**
 * Stores what the agent reported. What the store has no kind for, such as a usage update, is not
 * stored.
 */
export const recordAgentEvent = (store: Store, { agentEvent, runId }: RecordAgentEventInput) => {
  const eventPayload = createEventPayload(agentEvent)

  if (eventPayload) {
    createRunEvent(store, { ...eventPayload, runId })
  }
}

export const recordDeniedTools = (store: Store, { deniedTools, runId }: RecordDeniedToolsInput) => {
  for (const deniedTool of deniedTools) {
    createRunEvent(store, { kind: EventKind.Note, payload: JSON.stringify({ deniedTool }), runId })
  }
}

export const recordJudgment = (store: Store, { judgment, runId }: RecordJudgmentInput) => {
  createRunEvent(store, { kind: EventKind.Report, payload: JSON.stringify(judgment), runId })
}
