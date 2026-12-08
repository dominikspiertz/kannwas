import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { YAML } from 'bun'
import type { Definition, Ticket } from '../../../db'
import { EventKind, RunOutcome, RunStopReason, TicketStatus } from '../../../db'
import { advanceClock, freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { BoardProblem, BoardUnavailableError } from '../../board'
import type { ResolvedConfig } from '../../definition'
import { AdoptionState, adoptConfig, adoptDefinition, StageAgentState } from '../../definition'
import { createTestDefinition } from '../../definition/data-access/definition.fixtures'
import {
  createTestAgent,
  createTestAgentFile,
  testSystemPrompt,
} from '../../definition/domain/agent.fixtures'
import { createTestConfig } from '../../definition/domain/config.fixtures'
import { findEventsByRunId } from '../../event'
import * as Agent from '../../harness'
import { HarnessId } from '../../harness'
import { createTicket, findTicketById, updateTicket } from '../../ticket'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import {
  createRun,
  findLeaseByTicketId,
  findOpenRunsByTicketId,
  releaseLease,
} from '../data-access'
import { createTestRun } from '../data-access/run.fixtures'
import { LeaseHeldError } from './lease.errors'
import { acquireLease } from './lease-service'
import { RunStartProblem } from './run.types'
import { startRun } from './start-run-use-case'

const stageId = 'doing'
const pid = 4242
const { signal } = new AbortController()
const projectDir = '/project'
const msHeartbeatGap = 1000
const msLeaseTtl = 60_000
// The run timeout of the test config, two hours.
const msRunTimeout = 7_200_000
const prompt = 'Fix the login.'
const instructions = 'You implement.'
const messageEvent: Agent.AgentEvent = {
  content: { text: 'Working.', type: 'text' },
  sessionUpdate: 'agent_message_chunk',
}
const toolCallEvent: Agent.AgentEvent = {
  sessionUpdate: 'tool_call',
  title: 'Read',
  toolCallId: 'call-1',
}
const usageEvent: Agent.AgentEvent = { sessionUpdate: 'usage_update', size: 100, used: 10 }
const toolDeniedEvent: Agent.AgentEvent = {
  sessionUpdate: 'tool_denied',
  tool: 'Bash',
  toolCallId: 'call-1',
}
const turnResult: Awaited<ReturnType<typeof Agent.runAgent>> = {
  message: 'Done.',
  sessionId: 'session-1',
  stopReason: 'end_turn',
}
const cancelAfterToolDenied = ({ onEvent }: Parameters<typeof Agent.runAgent>[0]) => {
  onEvent(toolDeniedEvent)

  return Promise.resolve({ ...turnResult, stopReason: 'cancelled' as const })
}

describe('start-run-use-case', () => {
  describe('startRun', () => {
    const agent = createTestAgent({ harness: HarnessId.Opencode })
    const agentFile = createTestAgentFile(agent, instructions)
    const configText = YAML.stringify(
      createTestConfig({
        stages: [
          { agent: agent.id, id: stageId, label: 'Doing' },
          { id: 'review', label: 'Review' },
        ],
      })
    )

    let now: number
    let db: ReturnType<typeof createDb>['db']
    let tempDir: ReturnType<typeof createDb>['tempDir']
    let ticket: Ticket
    let ticketId: string
    let config: ResolvedConfig
    let definition: Definition
    let lostSignal: AbortSignal | undefined
    let runAgentSpy: ReturnType<typeof spyOn<typeof Agent, 'runAgent'>>

    const createStartInput = (
      input: Partial<Parameters<typeof startRun>[1]> = {}
    ): Parameters<typeof startRun>[1] => ({
      config,
      definition,
      onJudgment: () => Promise.resolve(true),
      pid,
      projectDir,
      prompt,
      signal,
      ticket,
      ...input,
    })

    // Async, so a run that cannot start rejects like one that fails.
    const startForTicket = async (input: Partial<Parameters<typeof startRun>[1]> = {}) =>
      await startRun(db, createStartInput(input)).execution

    const startStoppedForTicket = () => startForTicket({ signal: AbortSignal.abort() })

    const findAgentEvents = (runId: string) =>
      findEventsByRunId(db, runId).filter(({ kind }) => kind !== EventKind.Report)

    const endWithVerdict = (verdict: Record<string, unknown>) =>
      runAgentSpy.mockReset().mockResolvedValueOnce({
        ...turnResult,
        message: `Done.\n\n\`\`\`json\n${JSON.stringify({ reason: 'Because.', report: 'Report.', ...verdict })}\n\`\`\``,
      })

    const findRunRows = () =>
      db.$client
        .query<{ error: string | null; outcome: string | null; stopReason: string | null }, []>(
          'select error, outcome, stop_reason as stopReason from run'
        )
        .all()

    const findStopReasons = () => findRunRows().map(({ stopReason }) => stopReason)

    beforeEach(() => {
      now = freezeClock()
      ;({ db, tempDir } = createDb())
      const adoption = adoptConfig(db, {
        agentFiles: [agentFile],
        configText,
        now,
        systemPrompt: testSystemPrompt,
      })

      if (adoption.state !== AdoptionState.Adopted) {
        throw new Error('The fixture config was not adopted.')
      }

      ;({ config, definition } = adoption)
      ticket = createTicket(db, createTestTicket({ stageId }))
      ticketId = ticket.id
      runAgentSpy = spyOn(Agent, 'runAgent').mockResolvedValueOnce(turnResult)
    })

    afterEach(async () => {
      restoreClock()
      await destroyDb({ db, tempDir })
    })

    it('answers with what the agent said', async () => {
      const { message } = await startForTicket()
      expect(message).toBe('Done.')
    })

    it('records the run of the agent in the stage of the ticket', async () => {
      const { run } = await startForTicket()

      expect(run).toMatchObject({
        agent: agent.id,
        attempt: 1,
        harness: agent.harness,
        model: agent.model,
        stageId,
        startedAt: now,
        ticketId,
      })
    })

    it('closes the run as halted, because its message holds no verdict', async () => {
      const { run } = await startForTicket()

      expect(run).toMatchObject({
        closedAt: now,
        outcome: RunOutcome.Halted,
        stoppedAt: now,
        stopReason: RunStopReason.EndTurn,
      })
    })

    it('counts the stop of a cancelled turn as cancelled', async () => {
      runAgentSpy.mockReset().mockResolvedValueOnce({ ...turnResult, stopReason: 'cancelled' })

      const { run } = await startStoppedForTicket()

      expect(run.stopReason).toBe(RunStopReason.Cancelled)
    })

    it('holds the ticket for a person when the run ends without a verdict', async () => {
      await startForTicket()
      const storedTicket = findTicketById(db, ticketId)

      expect(storedTicket?.status).toBe(TicketStatus.AwaitingHuman)
    })

    it('frees the ticket for the next start when the daemon cancelled the turn', async () => {
      runAgentSpy.mockReset().mockResolvedValueOnce({ ...turnResult, stopReason: 'cancelled' })

      await startStoppedForTicket()
      const storedTicket = findTicketById(db, ticketId)

      expect(storedTicket?.status).toBe(TicketStatus.None)
    })

    it('fails a turn that was cancelled although nobody stopped it and no tool was refused', async () => {
      runAgentSpy.mockReset().mockResolvedValueOnce({ ...turnResult, stopReason: 'cancelled' })

      const startInterruptedRun = startForTicket()

      await expect(startInterruptedRun).rejects.toThrow(
        expect.objectContaining({
          runStartFailure: expect.objectContaining({ problem: RunStartProblem.Interrupted }),
        })
      )
    })

    it('stores a turn nobody stopped as interrupted', async () => {
      runAgentSpy.mockReset().mockResolvedValueOnce({ ...turnResult, stopReason: 'cancelled' })

      await Promise.allSettled([startForTicket()])
      const stopReasons = findStopReasons()

      expect(stopReasons).toEqual([RunStopReason.Interrupted])
    })

    it('ends a turn the harness cancelled after a refused tool as halted for a person to look at', async () => {
      runAgentSpy.mockReset().mockImplementationOnce(cancelAfterToolDenied)

      const { run } = await startForTicket()

      expect(run).toMatchObject({
        outcome: RunOutcome.Halted,
        stopReason: RunStopReason.ToolDenied,
      })
    })

    it('holds the ticket after a refused tool, so the agent does not ask again at once', async () => {
      runAgentSpy.mockReset().mockImplementationOnce(cancelAfterToolDenied)

      await startForTicket()
      const storedTicket = findTicketById(db, ticketId)

      expect(storedTicket?.status).toBe(TicketStatus.AwaitingHuman)
    })

    it('still records the tool that was refused when the turn is cancelled', async () => {
      runAgentSpy.mockReset().mockImplementationOnce(cancelAfterToolDenied)
      const { run } = await startForTicket()

      const storedEvents = findEventsByRunId(db, run.id).map(({ kind, payload }) => [kind, payload])

      expect(storedEvents).toEqual([[EventKind.ToolDenied, JSON.stringify(toolDeniedEvent)]])
    })

    it('leaves a ticket a person moved to another stage as it is', async () => {
      runAgentSpy.mockReset().mockImplementationOnce(() => {
        updateTicket(db, ticketId, { stageId: 'review', status: TicketStatus.None })

        return Promise.resolve(turnResult)
      })

      await startForTicket()
      const storedTicket = findTicketById(db, ticketId)

      expect(storedTicket?.status).toBe(TicketStatus.None)
    })

    it('counts the attempts of the same ticket in the same stage', async () => {
      runAgentSpy.mockResolvedValueOnce(turnResult)
      await startForTicket()

      const { run } = await startForTicket()

      expect(run.attempt).toBe(2)
    })

    it('asks the agent with the system prompt, the instructions of its file and the prompt of the run', async () => {
      await startForTicket()

      expect(runAgentSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          prompts: [`${testSystemPrompt}\n\n${instructions}\n\n${prompt}`, expect.any(String)],
        })
      )
    })

    it('asks the agent with the harnesses of the config', async () => {
      await startForTicket()

      expect(runAgentSpy).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ harnesses: config.harnesses })
      )
    })

    it('leaves the system prompt out for a definition adopted without one', async () => {
      await startForTicket({ definition: { ...definition, systemPrompt: '' } })

      expect(runAgentSpy).toHaveBeenCalledWith(
        expect.objectContaining({ prompts: [`${instructions}\n\n${prompt}`, expect.any(String)] })
      )
    })

    it('times the agent out after the run timeout of the config when its file names none', async () => {
      const timeoutSpy = spyOn(AbortSignal, 'timeout')

      await startForTicket()

      expect(timeoutSpy).toHaveBeenNthCalledWith(1, msRunTimeout)
    })

    describe('when the timeout and a stop of the caller fire', () => {
      let stopController: AbortController
      let timeoutController: AbortController

      const startWithStopSignal = () => startForTicket({ signal: stopController.signal })

      const cancelAfter = (...controllers: AbortController[]) => {
        runAgentSpy.mockReset().mockImplementationOnce(() => {
          for (const controller of controllers) {
            controller.abort()
          }

          return Promise.resolve({ ...turnResult, stopReason: 'cancelled' as const })
        })
      }

      beforeEach(() => {
        stopController = new AbortController()
        timeoutController = new AbortController()
        // The timeout fires when the test says, not when the clock runs out.
        spyOn(AbortSignal, 'timeout').mockReturnValueOnce(timeoutController.signal)
      })

      it('stores a turn the timeout stopped as interrupted', async () => {
        cancelAfter(timeoutController)

        await Promise.allSettled([startWithStopSignal()])
        const stopReasons = findStopReasons()

        expect(stopReasons).toEqual([RunStopReason.Interrupted])
      })

      it('stores a turn the timeout stopped before the caller did as interrupted', async () => {
        cancelAfter(timeoutController, stopController)

        await Promise.allSettled([startWithStopSignal()])
        const stopReasons = findStopReasons()

        expect(stopReasons).toEqual([RunStopReason.Interrupted])
      })

      it('leaves the ticket errored when the timeout stopped the turn before the caller did', async () => {
        cancelAfter(timeoutController, stopController)

        await Promise.allSettled([startWithStopSignal()])
        const storedTicket = findTicketById(db, ticketId)

        expect(storedTicket?.status).toBe(TicketStatus.Errored)
      })

      it('stores a turn the caller stopped before the timeout fired as cancelled', async () => {
        cancelAfter(stopController, timeoutController)

        const { run } = await startWithStopSignal()

        expect(run.stopReason).toBe(RunStopReason.Cancelled)
      })

      it('frees the ticket when the caller stopped the turn before the timeout fired', async () => {
        cancelAfter(stopController, timeoutController)

        await startWithStopSignal()
        const storedTicket = findTicketById(db, ticketId)

        expect(storedTicket?.status).toBe(TicketStatus.None)
      })
    })

    it('holds the lease of the ticket while the agent works', async () => {
      let heldLease: ReturnType<typeof findLeaseByTicketId>
      runAgentSpy.mockReset().mockImplementationOnce(() => {
        heldLease = findLeaseByTicketId(db, ticketId)

        return Promise.resolve(turnResult)
      })

      const { run } = await startForTicket()

      expect(heldLease).toMatchObject({ pid, runId: run.id, ticketId })
    })

    it('marks the ticket as working while the agent works', async () => {
      let workingStatus: Ticket['status'] | undefined
      runAgentSpy.mockReset().mockImplementationOnce(() => {
        workingStatus = findTicketById(db, ticketId)?.status

        return Promise.resolve(turnResult)
      })

      await startForTicket()

      expect(workingStatus).toBe(TicketStatus.Working)
    })

    it('renews the lease on every event the agent reports', async () => {
      let heldLease: ReturnType<typeof findLeaseByTicketId>
      let later = now
      runAgentSpy.mockReset().mockImplementationOnce(({ onEvent }) => {
        later = advanceClock(msHeartbeatGap)
        onEvent(usageEvent)
        heldLease = findLeaseByTicketId(db, ticketId)

        return Promise.resolve(turnResult)
      })

      await startForTicket()

      expect(heldLease).toMatchObject({ lastHeartbeat: later })
    })

    it('releases the lease when the turn ends', async () => {
      await startForTicket()
      const remainingLease = findLeaseByTicketId(db, ticketId)

      expect(remainingLease).toBeUndefined()
    })

    it('stores what the agent reported, in order', async () => {
      runAgentSpy.mockReset().mockImplementationOnce(({ onEvent }) => {
        onEvent(messageEvent)
        onEvent(toolCallEvent)

        return Promise.resolve(turnResult)
      })

      const { run } = await startForTicket()
      const storedEvents = findAgentEvents(run.id).map(({ kind, seq }) => [kind, seq])

      expect(storedEvents).toEqual([
        [EventKind.Message, 0],
        [EventKind.ToolCall, 1],
      ])
    })

    it('stores no event for a report the store has no kind for', async () => {
      runAgentSpy.mockReset().mockImplementationOnce(({ onEvent }) => {
        onEvent(usageEvent)

        return Promise.resolve(turnResult)
      })

      const { run } = await startForTicket()
      const storedEvents = findAgentEvents(run.id)

      expect(storedEvents).toEqual([])
    })

    it('records each tool that was refused in the order it happened', async () => {
      runAgentSpy.mockReset().mockImplementationOnce(({ onEvent }) => {
        onEvent(messageEvent)
        onEvent(toolDeniedEvent)

        return Promise.resolve(turnResult)
      })

      const { run } = await startForTicket()
      const storedEvents = findAgentEvents(run.id).map(({ kind, payload, seq }) => [
        kind,
        payload,
        seq,
      ])

      expect(storedEvents).toEqual([
        [EventKind.Message, JSON.stringify(messageEvent), 0],
        [EventKind.ToolDenied, JSON.stringify(toolDeniedEvent), 1],
      ])
    })

    describe('when the agent ends with a verdict', () => {
      beforeEach(() => {
        ticket = updateTicket(db, ticketId, { reworkCount: 0 })
      })

      it('ends the failures of the ticket in a row for a run that ended without a verdict', async () => {
        updateTicket(db, ticketId, { failureCount: 2 })

        await startForTicket()
        const storedTicket = findTicketById(db, ticketId)

        expect(storedTicket?.failureCount).toBe(0)
      })

      it('keeps the failures of the ticket in a row when the daemon stopped the run', async () => {
        updateTicket(db, ticketId, { failureCount: 2 })
        runAgentSpy.mockReset().mockResolvedValueOnce({ ...turnResult, stopReason: 'cancelled' })

        await startStoppedForTicket()
        const storedTicket = findTicketById(db, ticketId)

        expect(storedTicket?.failureCount).toBe(2)
      })

      it('ends the failures of the ticket in a row', async () => {
        updateTicket(db, ticketId, { failureCount: 2 })
        endWithVerdict({ verdict: 'pass' })

        await startForTicket()
        const storedTicket = findTicketById(db, ticketId)

        expect(storedTicket?.failureCount).toBe(0)
      })

      it('closes the run as advanced and moves the ticket on after a pass', async () => {
        endWithVerdict({ verdict: 'pass' })

        const { run } = await startForTicket()

        expect(run.outcome).toBe(RunOutcome.Advanced)
      })

      it('leaves the ticket in the next stage, free to run, after a pass', async () => {
        endWithVerdict({ verdict: 'pass' })

        await startForTicket()
        const storedTicket = findTicketById(db, ticketId)

        expect(storedTicket).toMatchObject({
          stageId: 'review',
          status: TicketStatus.None,
        })
      })

      it('counts a rework and hands the ticket to a person when no stage is before', async () => {
        endWithVerdict({ verdict: 'rework' })

        await startForTicket()
        const storedTicket = findTicketById(db, ticketId)

        expect(storedTicket).toMatchObject({
          reworkCount: 1,
          stageId,
          status: TicketStatus.AwaitingHuman,
        })
      })

      it('goes where a rework is routed', async () => {
        endWithVerdict({ route_to: 'review', verdict: 'rework' })

        await startForTicket()
        const storedTicket = findTicketById(db, ticketId)

        expect(storedTicket).toMatchObject({
          reworkCount: 1,
          stageId: 'review',
          status: TicketStatus.None,
        })
      })

      it('hands the ticket to a person at the rework that passes the cap', async () => {
        ticket = updateTicket(db, ticketId, { reworkCount: config.policy.runs.maxReworks })
        endWithVerdict({ route_to: 'review', verdict: 'rework' })

        await startForTicket()
        const storedTicket = findTicketById(db, ticketId)

        expect(storedTicket).toMatchObject({
          stageId,
          status: TicketStatus.AwaitingHuman,
        })
      })

      it('keeps the stage and the rework count of a run that ended without a verdict', async () => {
        ticket = updateTicket(db, ticketId, { reworkCount: 2 })

        await startForTicket()
        const storedTicket = findTicketById(db, ticketId)

        expect(storedTicket).toMatchObject({ reworkCount: 2, stageId })
      })

      it('holds a blocked ticket as blocked', async () => {
        endWithVerdict({ verdict: 'blocked' })

        await startForTicket()
        const storedTicket = findTicketById(db, ticketId)

        expect(storedTicket?.status).toBe(TicketStatus.BlockedExternal)
      })

      it('records the judgment as a report of the run', async () => {
        endWithVerdict({ verdict: 'pass' })

        const { run } = await startForTicket()
        const judgments = findEventsByRunId(db, run.id)
          .filter(({ kind }) => kind === EventKind.Report)
          .map(({ payload }) => JSON.parse(payload))

        expect(judgments).toEqual([
          {
            outcome: RunOutcome.Advanced,
            reason: 'Because.',
            reworkCount: 0,
            stage: { id: 'review', label: 'Review' },
            ticketStatus: TicketStatus.None,
            verdict: { reason: 'Because.', report: 'Report.', verdict: 'pass' },
          },
        ])
      })

      it('hands the judged run over while the run is still open', async () => {
        endWithVerdict({ verdict: 'pass' })
        let openRunCount = 0

        await startForTicket({
          onJudgment: () => {
            openRunCount = findOpenRunsByTicketId(db, ticketId).length

            return Promise.resolve(true)
          },
        })

        expect(openRunCount).toBe(1)
      })

      it('hands over the stage the ticket goes to', async () => {
        endWithVerdict({ verdict: 'pass' })
        const onJudgment = mock(() => Promise.resolve(true))

        await startForTicket({ onJudgment })

        expect(onJudgment).toHaveBeenCalledWith(
          expect.objectContaining({
            judgment: expect.objectContaining({ stage: { id: 'review', label: 'Review' } }),
          })
        )
      })

      it('asks the agent for its verdict in a follow-up that names the stages', async () => {
        endWithVerdict({ verdict: 'pass' })

        await startForTicket()

        expect(runAgentSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            prompts: [expect.any(String), expect.stringContaining('stage ids: `review`')],
          })
        )
      })

      it('keeps the ticket in its stage for a person when the judgment was not routed', async () => {
        endWithVerdict({ verdict: 'pass' })

        await startForTicket({ onJudgment: () => Promise.resolve(false) })
        const storedTicket = findTicketById(db, ticketId)

        expect(storedTicket).toMatchObject({
          stageId,
          status: TicketStatus.AwaitingHuman,
        })
      })

      it('records the hold, not the move, when the judgment was not routed', async () => {
        endWithVerdict({ verdict: 'pass' })

        const { run } = await startForTicket({ onJudgment: () => Promise.resolve(false) })
        const [report] = findEventsByRunId(db, run.id).filter(
          ({ kind }) => kind === EventKind.Report
        )
        const parsedReport = JSON.parse(report?.payload ?? '{}')

        expect(parsedReport).toMatchObject({
          ticketStatus: TicketStatus.AwaitingHuman,
        })
      })

      it('hands over the name of the agent', async () => {
        endWithVerdict({ verdict: 'pass' })
        const onJudgment = mock(() => Promise.resolve(true))

        await startForTicket({ onJudgment })

        expect(onJudgment).toHaveBeenCalledWith(expect.objectContaining({ agentName: agent.name }))
      })

      it('hands over nothing for a turn that did not end on its own', async () => {
        runAgentSpy.mockReset().mockResolvedValueOnce({ ...turnResult, stopReason: 'refusal' })
        const onJudgment = mock(() => Promise.resolve(true))

        await startForTicket({ onJudgment })

        expect(onJudgment).not.toHaveBeenCalled()
      })

      it('closes the run as failed and leaves the ticket in its stage when the judgment cannot be written', async () => {
        endWithVerdict({ verdict: 'pass' })
        const failure = new Error('board down')

        await Promise.allSettled([startForTicket({ onJudgment: () => Promise.reject(failure) })])
        const storedTicket = findTicketById(db, ticketId)

        expect(storedTicket).toMatchObject({
          stageId,
          status: TicketStatus.Errored,
        })
      })
    })

    describe('when the board cannot take the judgment', () => {
      it('stores the failure as an unavailable board', async () => {
        endWithVerdict({ verdict: 'pass' })
        const boardDown = new BoardUnavailableError({
          problem: BoardProblem.ToolMissing,
          tool: { executable: 'backlog', minimumVersion: '1.0.0' },
        })

        await Promise.allSettled([startForTicket({ onJudgment: () => Promise.reject(boardDown) })])
        const stopReasons = findStopReasons()

        expect(stopReasons).toEqual([RunStopReason.BoardUnavailable])
      })
    })

    describe('when the turn fails', () => {
      const failure = new Error('harness crashed')

      beforeEach(() => {
        runAgentSpy.mockReset().mockRejectedValueOnce(failure)
      })

      it('throws the failure again', async () => {
        const startFailingRun = startForTicket()
        await expect(startFailingRun).rejects.toThrow(failure)
      })

      it('closes the run as failed with the message of the failure', async () => {
        await Promise.allSettled([startForTicket()])
        const runRows = findRunRows()

        expect(runRows).toEqual([
          { error: failure.message, outcome: RunOutcome.Failed, stopReason: RunStopReason.Error },
        ])
      })

      it('leaves the ticket errored', async () => {
        await Promise.allSettled([startForTicket()])
        const storedTicket = findTicketById(db, ticketId)

        expect(storedTicket?.status).toBe(TicketStatus.Errored)
      })

      it('stores a failure the code has no name for as a plain error', async () => {
        await Promise.allSettled([startForTicket()])
        const stopReasons = findStopReasons()

        expect(stopReasons).toEqual([RunStopReason.Error])
      })

      it('counts the failure on the ticket', async () => {
        updateTicket(db, ticketId, { failureCount: 1 })

        await Promise.allSettled([startForTicket()])
        const storedTicket = findTicketById(db, ticketId)

        expect(storedTicket?.failureCount).toBe(2)
      })

      it('releases the lease', async () => {
        await Promise.allSettled([startForTicket()])
        const remainingLease = findLeaseByTicketId(db, ticketId)

        expect(remainingLease).toBeUndefined()
      })

      it('leaves no run open', async () => {
        await Promise.allSettled([startForTicket()])
        const openRuns = findOpenRunsByTicketId(db, ticketId)

        expect(openRuns).toEqual([])
      })
    })

    describe('when the lease is gone while the agent works', () => {
      beforeEach(() => {
        runAgentSpy.mockReset().mockImplementationOnce(({ onEvent, signal: agentSignal }) => {
          releaseLease(db, findOpenRunsByTicketId(db, ticketId)[0]?.id ?? '')
          onEvent(messageEvent)
          lostSignal = agentSignal

          return Promise.resolve(turnResult)
        })
      })

      it('stops the agent', async () => {
        await Promise.allSettled([startForTicket()])
        expect(lostSignal?.aborted).toBe(true)
      })

      it('closes the run as failed and says the lease was lost', async () => {
        await Promise.allSettled([startForTicket()])
        const runRows = findRunRows()

        expect(runRows).toEqual([
          {
            error: expect.stringContaining('lost its lease'),
            outcome: RunOutcome.Failed,
            stopReason: RunStopReason.LeaseLost,
          },
        ])
      })

      it('stores the failure as a lost lease', async () => {
        await Promise.allSettled([startForTicket()])
        const stopReasons = findStopReasons()

        expect(stopReasons).toEqual([RunStopReason.LeaseLost])
      })

      it('stores nothing the agent said after the loss', async () => {
        await Promise.allSettled([startForTicket()])
        const storedEvents = db.$client.query('select id from event').all()

        expect(storedEvents).toEqual([])
      })
    })

    describe('when the ticket is held by another run', () => {
      beforeEach(() => {
        const { hash } = createTestDefinition()
        adoptDefinition(db, createTestDefinition({ hash }))
        const heldRun = createRun(db, createTestRun({ definitionHash: hash, ticketId }))
        acquireLease(db, { now, pid, runId: heldRun.id, ticketId, ttl: msLeaseTtl })
      })

      it('refuses with the lease that holds it', async () => {
        const startHeldRun = startForTicket()
        await expect(startHeldRun).rejects.toThrow(LeaseHeldError)
      })

      it('leaves no new run behind', async () => {
        await Promise.allSettled([startForTicket()])
        const runRows = findRunRows()

        // The one row is the run that holds the ticket, left as it was.
        expect(runRows).toEqual([{ error: null, outcome: null, stopReason: null }])
      })
    })

    describe('when no run can start', () => {
      it.each([
        ['a stage that no agent works', 'review', StageAgentState.StageHasNoAgent],
        ['a stage the definition does not have', 'nowhere', StageAgentState.StageUnknown],
      ])('refuses %s', async (_description, ticketStageId, state) => {
        const startInStage = startForTicket({ ticket: { ...ticket, stageId: ticketStageId } })

        await expect(startInStage).rejects.toThrow(
          expect.objectContaining({
            runStartFailure: {
              problem: RunStartProblem.StageAgentUnavailable,
              stageAgent: { state },
              stageId: ticketStageId,
            },
          })
        )
      })

      it('throws before it returns when the run cannot be written', () => {
        db.$client.run('alter table run rename column harness to adapter')

        const startInOldStore = () => startRun(db, createStartInput())

        expect(startInOldStore).toThrow('table run has no column named harness')
      })

      it('refuses a stage whose agent file the definition does not hold', async () => {
        const startWithoutFile = startForTicket({ definition: { ...definition, agentFiles: {} } })

        await expect(startWithoutFile).rejects.toThrow(
          expect.objectContaining({
            runStartFailure: {
              problem: RunStartProblem.StageAgentUnavailable,
              stageAgent: { agentId: agent.id, state: StageAgentState.AgentFileMissing },
              stageId,
            },
          })
        )
      })
    })
  })
})
