import type { Event, Run, Store } from '../../../db'
import { EventKind, RunOutcome, RunStopReason } from '../../../db'
import { convertDurationToMs, convertToError, createId } from '../../../shared/utils'
import type { AgentEvent } from '../../agent'
import { runAgent } from '../../agent'
import { findStageAgent, StageAgentState } from '../../definition'
import { appendEvent } from '../../event'
import { countRunsByTicketIdAndStageId, createRun } from '../data-access'
import { createEventPayload } from './event-service'
import { acquireLease, refreshLease } from './lease-service'
import { RunStartError } from './run.errors'
import { RunStartProblem } from './run.types'
import { classifyRunStopReason } from './run-service'
import { settleRun } from './settle-run-use-case'
import type {
  ExecuteRunInput,
  OpenRunInput,
  StartRunInput,
  StartRunResult,
} from './start-run-use-case.types'

const createRunWithLease = (
  store: Store,
  { agent, definitionHash, pid, stageId, ticketId, ttl }: OpenRunInput
) =>
  // The run row and its lease are written together, so a ticket that is held leaves no run behind.
  // The store is one synchronous connection, so its calls inside the callback run in the transaction.
  store.transaction(() => {
    const now = Date.now()
    const { runCount } = countRunsByTicketIdAndStageId(store, ticketId, stageId) ?? { runCount: 0 }
    const run = createRun(store, {
      adapter: agent.provider,
      agent: agent.id,
      attempt: runCount + 1,
      definitionHash,
      id: createId(),
      model: agent.model,
      stageId,
      startedAt: now,
      ticketId,
    })

    acquireLease(store, { now, pid, runId: run.id, ticketId, ttl })

    return run
  })

// Every event of a run takes the next seq, so the order the agent reported is the order stored.
const createEventRecorder = (store: Store, runId: Run['id']) => {
  let seq = 0

  const recordEvent = (payload: Pick<Event, 'kind' | 'payload'>) => {
    appendEvent(store, { ...payload, at: Date.now(), id: createId(), runId, seq })
    seq += 1
  }

  return {
    noteDeniedTools: (deniedTools: string[]) => {
      for (const deniedTool of deniedTools) {
        recordEvent({ kind: EventKind.Note, payload: JSON.stringify({ deniedTool }) })
      }
    },
    recordAgentEvent: (agentEvent: AgentEvent) => {
      const eventPayload = createEventPayload(agentEvent)

      if (eventPayload) {
        recordEvent(eventPayload)
      }
    },
  }
}

// Settling a run frees its lease, whether the turn ends or fails. A turn that fails closes the run as
// failed and throws again.
const executeRun = async (
  store: Store,
  { agent, projectDir, run, sessionPrompt, signal, ttl }: ExecuteRunInput
) => {
  const leaseLossController = new AbortController()
  let isLeaseLost = false
  const { noteDeniedTools, recordAgentEvent } = createEventRecorder(store, run.id)

  // The heartbeat is every event the agent reports, so a run that says nothing expires. A lease that
  // is gone cannot be renewed, so the agent is stopped instead of working on without one.
  const observeEvent = (agentEvent: AgentEvent) => {
    if (!refreshLease(store, { now: Date.now(), runId: run.id, ttl })) {
      isLeaseLost = true
      leaseLossController.abort()

      return
    }

    recordAgentEvent(agentEvent)
  }

  try {
    const {
      deniedTools,
      message,
      stopReason: agentStopReason,
    } = await runAgent({
      agent,
      onEvent: observeEvent,
      projectDir,
      prompt: sessionPrompt,
      signal: AbortSignal.any([signal, leaseLossController.signal]),
    })

    if (isLeaseLost) {
      throw new RunStartError({ problem: RunStartProblem.LeaseLost, runId: run.id })
    }

    // The agent stops with the same reason for a stop from outside and for its own timeout; only
    // the signal of the caller tells them apart. A timeout is a failure, so the stall rule sees it.
    if (agentStopReason === 'cancelled' && !signal.aborted) {
      throw new RunStartError({ problem: RunStartProblem.TimedOut, runId: run.id })
    }

    noteDeniedTools(deniedTools)

    // No verdict is read from the message yet, so a turn that ended counts as halted.
    const closedRun = settleRun(store, run, {
      outcome: RunOutcome.Halted,
      stopReason: classifyRunStopReason(agentStopReason),
    })

    return { message, run: closedRun }
  } catch (error) {
    settleRun(store, run, {
      error: convertToError(error).message,
      outcome: RunOutcome.Failed,
      stopReason: RunStopReason.Error,
    })

    throw error
  }
}

/**
 * Runs the agent of the stage a ticket stands in, once, under the definition the caller holds. The
 * caller has read the ticket and parsed the config; this does not look at the store again for
 * them. The run row and the lease of the ticket are written first; the prompt is the system prompt
 * of the definition, when it has one, the agent prompt and the prompt of the run. Every event the
 * agent reports is stored and keeps the lease alive. The run is closed when the turn ends, as
 * halted until a verdict is read, or as failed when the turn throws. The lease is released either way.
 */
export const startRun = async (
  store: Store,
  { config, definition, pid, projectDir, prompt, signal, ticket }: StartRunInput
): Promise<StartRunResult> => {
  const stageAgentResult = findStageAgent({ ...definition, config }, ticket.stageId)

  if (stageAgentResult.state !== StageAgentState.Found) {
    throw new RunStartError({
      problem: RunStartProblem.StageAgentUnavailable,
      stageAgent: stageAgentResult,
      stageId: ticket.stageId,
    })
  }

  const { agent, agentPrompt, systemPrompt } = stageAgentResult
  const { idleTimeout, timeout } = config.policy.runs
  const ttl = convertDurationToMs(idleTimeout)

  const run = createRunWithLease(store, {
    agent,
    definitionHash: definition.hash,
    pid,
    stageId: ticket.stageId,
    ticketId: ticket.id,
    ttl,
  })

  return await executeRun(store, {
    agent: { ...agent, timeout: agent.timeout ?? timeout },
    projectDir,
    run,
    sessionPrompt: [systemPrompt, agentPrompt, prompt].filter(Boolean).join('\n\n'),
    signal,
    ttl,
  })
}
