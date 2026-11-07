import parseDuration from 'parse-duration'
import type { Event, Run, Store } from '../../../db'
import { EventKind, RunOutcome, RunStopReason } from '../../../db'
import { convertToError, createId } from '../../../shared/utils'
import type { AgentEvent } from '../../agent'
import { runAgent } from '../../agent'
import { findCurrentDefinition, findStageAgent, StageAgentState } from '../../definition'
import { appendEvent } from '../../event'
import { findTicketById } from '../../ticket'
import {
  closeRun,
  countRunsByTicketIdAndStageId,
  createRun,
  releaseLease,
  stopRun,
} from '../data-access'
import { createEventPayload } from './event-service'
import { acquireLease, refreshLease } from './lease-service'
import { RunStartError } from './run.errors'
import { RunStartProblem } from './run.types'
import { classifyRunStopReason } from './run-service'
import type {
  ExecuteRunInput,
  OpenRunInput,
  SettleRunInput,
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

const settleRun = (
  store: Store,
  runId: Run['id'],
  { error = null, outcome, stopReason }: SettleRunInput
) =>
  // The stop of the session and the close of the run are one fact, so a failure between them leaves neither.
  store.transaction(() => {
    const now = Date.now()

    stopRun(store, runId, { stoppedAt: now, stopReason })

    return closeRun(store, runId, { closedAt: now, error, outcome })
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

// The lease is released whether the turn ends or fails, because nobody else can free it before it
// expires. A turn that fails closes the run as failed and throws again.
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

    noteDeniedTools(deniedTools)

    // No verdict is read from the message yet, so a turn that ended counts as halted.
    const closedRun = settleRun(store, run.id, {
      outcome: RunOutcome.Halted,
      stopReason: classifyRunStopReason(agentStopReason),
    })

    return { message, run: closedRun }
  } catch (error) {
    settleRun(store, run.id, {
      error: convertToError(error).message,
      outcome: RunOutcome.Failed,
      stopReason: RunStopReason.Error,
    })

    throw error
  } finally {
    releaseLease(store, run.id)
  }
}

/**
 * Runs the agent of the stage a ticket stands in, once. The run row and the lease of the ticket
 * are written first; the prompt is the system prompt of the definition, when it has one, the agent prompt and the prompt of the run. Every event the
 * agent reports is stored and keeps the lease alive. The run is closed when the turn ends, as
 * halted until a verdict is read, or as failed when the turn throws. The lease is released either way.
 */
export const startRun = async (
  store: Store,
  { pid, projectDir, prompt, signal, ticketId }: StartRunInput
): Promise<StartRunResult> => {
  const ticket = findTicketById(store, ticketId)

  if (!ticket) {
    throw new RunStartError({ problem: RunStartProblem.TicketUnknown, ticketId })
  }

  const definition = findCurrentDefinition(store)

  if (!definition) {
    throw new RunStartError({ problem: RunStartProblem.NoDefinition })
  }

  const stageAgentResult = findStageAgent(definition, ticket.stageId)

  if (stageAgentResult.state !== StageAgentState.Found) {
    throw new RunStartError({
      problem: RunStartProblem.StageAgentUnavailable,
      stageAgent: stageAgentResult,
      stageId: ticket.stageId,
    })
  }

  const { agent, agentPrompt, config, systemPrompt } = stageAgentResult
  const { idleTimeout, timeout } = config.policy.runs
  const ttl = parseDuration(idleTimeout)

  if (!ttl) {
    throw new RunStartError({ problem: RunStartProblem.ConfigUnreadable })
  }

  const run = createRunWithLease(store, {
    agent,
    definitionHash: definition.hash,
    pid,
    stageId: ticket.stageId,
    ticketId,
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
