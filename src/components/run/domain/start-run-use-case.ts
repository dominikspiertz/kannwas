import type { Run, Store } from '../../../db'
import { EventKind, RunOutcome, RunStopReason, TicketStatus } from '../../../db'
import { convertDurationToMs, convertToError, createId, Separator } from '../../../shared/utils'
import { findStageAgent, StageAgentState } from '../../definition'
import { findEventByRunIdAndKind } from '../../event'
import type { AgentEvent } from '../../harness'
import { runAgent } from '../../harness'
import { updateTicketInStage } from '../../ticket'
import { countRunsByTicketIdAndStageId, createRun } from '../data-access'
import { holdJudgment, judgeVerdict } from './judge-verdict-service'
import { acquireLease, refreshLease } from './lease-service'
import { parseVerdict } from './parse-verdict-service'
import { recordAgentEvent, recordJudgment } from './record-run-event-use-case'
import { RunStartError } from './run.errors'
import { RunStartProblem } from './run.types'
import { classifyRunFailure, classifyRunStopReason } from './run-service'
import { settleRun } from './settle-run-use-case'
import type {
  ConcludeTurnInput,
  ExecuteRunInput,
  ExecuteRunResult,
  JudgeTurnInput,
  OpenRunInput,
  RequireStopReasonInput,
  StartRunInput,
  StartRunResult,
} from './start-run-use-case.types'
import { createVerdictPrompt } from './verdict-prompt-service'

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
      agent: agent.id,
      attempt: runCount + 1,
      definitionHash,
      harness: agent.harness,
      id: createId(),
      model: agent.model,
      stageId,
      startedAt: now,
      ticketId,
    })

    acquireLease(store, { now, pid, runId: run.id, ticketId, ttl })
    updateTicketInStage(store, ticketId, stageId, { status: TicketStatus.Working, updatedAt: now })

    return run
  })

const judgeTurn = ({ config, message, run, ticket }: JudgeTurnInput) =>
  judgeVerdict({
    maxReworks: config.policy.runs.maxReworks,
    parseVerdictResult: parseVerdict(message),
    reworkCount: ticket.reworkCount,
    stageId: run.stageId,
    stages: config.stages,
  })

// A stop nobody asked for and no refused tool behind it is a failure, so the stall rule sees it.
const requireStopReason = (store: Store, { runId, ...classifyInput }: RequireStopReasonInput) => {
  const toolDeniedEvent = findEventByRunIdAndKind(store, runId, EventKind.ToolDenied)
  const stopReason = classifyRunStopReason({
    ...classifyInput,
    wasToolDenied: toolDeniedEvent !== undefined,
  })

  if (!stopReason) {
    throw new RunStartError({ problem: RunStartProblem.Interrupted, runId })
  }

  return stopReason
}

const failRun = (store: Store, run: Run, error: Error) =>
  settleRun(store, run, {
    error: error.message,
    outcome: RunOutcome.Failed,
    stopReason: classifyRunFailure(error),
  })

// Only a turn that ended on its own has a verdict to read. Any other stop leaves the ticket with a
// person, as before.
const concludeTurn = async (
  store: Store,
  { agentName, onJudgment, stopReason, ...judgeInput }: ConcludeTurnInput
) => {
  const judgment = stopReason === RunStopReason.EndTurn ? judgeTurn(judgeInput) : undefined
  let settledJudgment = judgment

  if (judgment) {
    const isRouted = await onJudgment({
      agentName,
      judgment,
      run: judgeInput.run,
      ticket: judgeInput.ticket,
    })

    settledJudgment = isRouted ? judgment : holdJudgment(judgment)

    // Recorded after the judgment is written, so a write that fails leaves no report of a judgment
    // that never happened.
    recordJudgment(store, { judgment: settledJudgment, runId: judgeInput.run.id })
  }

  return settleRun(store, judgeInput.run, {
    nextStageId: settledJudgment?.stage?.id,
    outcome: settledJudgment?.outcome ?? RunOutcome.Halted,
    reworkCount: settledJudgment?.reworkCount,
    stopReason,
    ticketStatus: settledJudgment?.ticketStatus,
  })
}

// Settling a run frees its lease, whether the turn ends or fails. A turn that fails closes the run as
// failed and throws again.
const executeRun = async (
  store: Store,
  { agent, config, projectDir, prompts, run, signal, ttl, ...turnInput }: ExecuteRunInput
): Promise<ExecuteRunResult> => {
  const leaseLossController = new AbortController()
  const timeoutSignal = AbortSignal.timeout(
    convertDurationToMs(agent.timeout ?? config.policy.runs.timeout)
  )
  const stopSignal = AbortSignal.any([signal, timeoutSignal, leaseLossController.signal])
  let isLeaseLost = false

  // The heartbeat is every event of the run, a refused tool included, so a run that says nothing expires. A lease that
  // is gone cannot be renewed, so the agent is stopped instead of working on without one.
  const observeEvent = (agentEvent: AgentEvent) => {
    if (!refreshLease(store, { now: Date.now(), runId: run.id, ttl })) {
      isLeaseLost = true
      leaseLossController.abort()

      return
    }

    recordAgentEvent(store, { agentEvent, runId: run.id })
  }

  try {
    const { message, stopReason: agentStopReason } = await runAgent({
      agent,
      harnesses: config.harnesses,
      onEvent: observeEvent,
      projectDir,
      prompts,
      signal: stopSignal,
    })

    if (isLeaseLost) {
      throw new RunStartError({ problem: RunStartProblem.LeaseLost, runId: run.id })
    }

    // The timeout and a stop of the caller may both have fired by now. The combined signal keeps the
    // reason of the one that fired first, and that one stopped the agent.
    const isTimedOut = stopSignal.aborted && stopSignal.reason === timeoutSignal.reason

    const stopReason = requireStopReason(store, {
      agentStopReason,
      isStopRequested: signal.aborted && !isTimedOut,
      runId: run.id,
    })

    const closedRun = await concludeTurn(store, {
      ...turnInput,
      config,
      message,
      run,
      stopReason,
    })

    return { message, run: closedRun }
  } catch (error) {
    failRun(store, run, convertToError(error))

    throw error
  }
}

/**
 * Runs the agent of the stage a ticket stands in, once, under the definition the caller holds. The
 * caller has read the ticket and parsed the config. The run row and the lease are written before
 * this returns, and a failure to write them is thrown here, so the caller knows no run started. The
 * agent then works in `execution`. When the work turn ends on its own, the agent is asked for its
 * verdict in a fixed follow-up of the same session; the verdict is judged, handed to `onJudgment`
 * and only then stored, so the board is written before the store. A missing or invalid verdict
 * leaves the run halted, any other stop halts it too, and a throw closes it as failed. The lease is
 * released in every case.
 */
export const startRun = (
  store: Store,
  { config, definition, onJudgment, pid, projectDir, prompt, signal, ticket }: StartRunInput
): StartRunResult => {
  const stageAgentResult = findStageAgent({ ...definition, config }, ticket.stageId)

  if (stageAgentResult.state !== StageAgentState.Found) {
    throw new RunStartError({
      problem: RunStartProblem.StageAgentUnavailable,
      stageAgent: stageAgentResult,
      stageId: ticket.stageId,
    })
  }

  const { agent, agentPrompt, systemPrompt } = stageAgentResult
  const { idleTimeout } = config.policy.runs
  const ttl = convertDurationToMs(idleTimeout)

  const run = createRunWithLease(store, {
    agent,
    definitionHash: definition.hash,
    pid,
    stageId: ticket.stageId,
    ticketId: ticket.id,
    ttl,
  })

  return {
    execution: executeRun(store, {
      agent,
      agentName: agent.name,
      config,
      onJudgment,
      projectDir,
      // The work, then the fixed request for the verdict, in the same session.
      prompts: [
        [systemPrompt, agentPrompt, prompt].filter(Boolean).join(Separator.BlankLine),
        createVerdictPrompt({ stageId: ticket.stageId, stages: config.stages }),
      ],
      run,
      signal,
      ticket,
      ttl,
    }),
  }
}
