import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { YAML } from 'bun'
import type { Definition, Ticket } from '../../../db'
import { EventKind, RunOutcome, RunStopReason, TicketStatus } from '../../../db'
import { advanceClock, freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import * as Agent from '../../agent'
import { AgentProviderId } from '../../agent'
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
const turnResult: Awaited<ReturnType<typeof Agent.runAgent>> = {
  deniedTools: [],
  message: 'Done.',
  sessionId: 'session-1',
  stopReason: 'end_turn',
}

describe('start-run-use-case', () => {
  describe('startRun', () => {
    const agent = createTestAgent({ provider: AgentProviderId.Opencode })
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

    const startForTicket = (input: Partial<Parameters<typeof startRun>[1]> = {}) =>
      startRun(db, { config, definition, pid, projectDir, prompt, signal, ticket, ...input })

    const startStoppedForTicket = () => startForTicket({ signal: AbortSignal.abort() })

    const findRunRows = () =>
      db.$client
        .query<{ error: string | null; outcome: string; stopReason: string }, []>(
          'select error, outcome, stop_reason as stopReason from run'
        )
        .all()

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
        adapter: agent.provider,
        agent: agent.id,
        attempt: 1,
        model: agent.model,
        stageId,
        startedAt: now,
        ticketId,
      })
    })

    it('closes the run as halted, because no verdict is read yet', async () => {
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
      expect(findTicketById(db, ticketId)?.status).toBe(TicketStatus.AwaitingHuman)
    })

    it('frees the ticket for the next start when the daemon cancelled the turn', async () => {
      runAgentSpy.mockReset().mockResolvedValueOnce({ ...turnResult, stopReason: 'cancelled' })

      await startStoppedForTicket()

      expect(findTicketById(db, ticketId)?.status).toBe(TicketStatus.None)
    })

    it('fails a turn that was cancelled although nobody stopped it and no tool was refused', async () => {
      runAgentSpy.mockReset().mockResolvedValueOnce({ ...turnResult, stopReason: 'cancelled' })

      const startInterruptedRun = () => startForTicket()

      await expect(startInterruptedRun()).rejects.toThrow(
        expect.objectContaining({
          runStartFailure: expect.objectContaining({ problem: RunStartProblem.Interrupted }),
        })
      )
    })

    it('ends a turn the harness cancelled after a refused tool as halted for a person to look at', async () => {
      runAgentSpy
        .mockReset()
        .mockResolvedValueOnce({ ...turnResult, deniedTools: ['Bash'], stopReason: 'cancelled' })

      const { run } = await startForTicket()

      expect(run).toMatchObject({
        outcome: RunOutcome.Halted,
        stopReason: RunStopReason.ToolDenied,
      })
    })

    it('holds the ticket after a refused tool, so the agent does not ask again at once', async () => {
      runAgentSpy
        .mockReset()
        .mockResolvedValueOnce({ ...turnResult, deniedTools: ['Bash'], stopReason: 'cancelled' })

      await startForTicket()

      expect(findTicketById(db, ticketId)?.status).toBe(TicketStatus.AwaitingHuman)
    })

    it('still notes the tool that was refused when the turn is cancelled', async () => {
      runAgentSpy
        .mockReset()
        .mockResolvedValueOnce({ ...turnResult, deniedTools: ['Bash'], stopReason: 'cancelled' })
      const { run } = await startForTicket()

      const storedEvents = findEventsByRunId(db, run.id).map(({ kind, payload }) => [kind, payload])

      expect(storedEvents).toEqual([[EventKind.Note, JSON.stringify({ deniedTool: 'Bash' })]])
    })

    it('leaves a ticket a person moved to another stage as it is', async () => {
      runAgentSpy.mockReset().mockImplementationOnce(() => {
        updateTicket(db, ticketId, { stageId: 'review', status: TicketStatus.None })

        return Promise.resolve(turnResult)
      })

      await startForTicket()

      expect(findTicketById(db, ticketId)?.status).toBe(TicketStatus.None)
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
        expect.objectContaining({ prompt: `${testSystemPrompt}\n\n${instructions}\n\n${prompt}` })
      )
    })

    it('leaves the system prompt out for a definition adopted without one', async () => {
      await startForTicket({ definition: { ...definition, systemPrompt: '' } })

      expect(runAgentSpy).toHaveBeenCalledWith(
        expect.objectContaining({ prompt: `${instructions}\n\n${prompt}` })
      )
    })

    it('gives the agent the run timeout of the config when its file names none', async () => {
      await startForTicket()

      expect(runAgentSpy).toHaveBeenCalledWith(
        expect.objectContaining({ agent: expect.objectContaining({ timeout: '2h' }) })
      )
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
      const storedEvents = findEventsByRunId(db, run.id).map(({ kind, seq }) => [kind, seq])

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
      const storedEvents = findEventsByRunId(db, run.id)

      expect(storedEvents).toEqual([])
    })

    it('notes each tool that was refused, after what the agent reported', async () => {
      runAgentSpy.mockReset().mockImplementationOnce(({ onEvent }) => {
        onEvent(messageEvent)

        return Promise.resolve({ ...turnResult, deniedTools: ['Bash'] })
      })

      const { run } = await startForTicket()
      const storedEvents = findEventsByRunId(db, run.id).map(({ kind, payload, seq }) => [
        kind,
        payload,
        seq,
      ])

      expect(storedEvents).toEqual([
        [EventKind.Message, JSON.stringify(messageEvent), 0],
        [EventKind.Note, JSON.stringify({ deniedTool: 'Bash' }), 1],
      ])
    })

    describe('when the turn fails', () => {
      const failure = new Error('harness crashed')

      beforeEach(() => {
        runAgentSpy.mockReset().mockRejectedValueOnce(failure)
      })

      it('throws the failure again', async () => {
        const startFailingRun = () => startForTicket()
        await expect(startFailingRun()).rejects.toThrow(failure)
      })

      it('closes the run as failed with the message of the failure', async () => {
        await startForTicket().catch(() => undefined)
        const runRows = findRunRows()

        expect(runRows).toEqual([
          { error: failure.message, outcome: RunOutcome.Failed, stopReason: RunStopReason.Error },
        ])
      })

      it('leaves the ticket errored', async () => {
        await startForTicket().catch(() => undefined)
        expect(findTicketById(db, ticketId)?.status).toBe(TicketStatus.Errored)
      })

      it('releases the lease', async () => {
        await startForTicket().catch(() => undefined)
        const remainingLease = findLeaseByTicketId(db, ticketId)

        expect(remainingLease).toBeUndefined()
      })

      it('leaves no run open', async () => {
        await startForTicket().catch(() => undefined)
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
        await startForTicket().catch(() => undefined)
        expect(lostSignal?.aborted).toBe(true)
      })

      it('closes the run as failed and says the lease was lost', async () => {
        await startForTicket().catch(() => undefined)
        const runRows = findRunRows()

        expect(runRows).toEqual([
          {
            error: expect.stringContaining('lost its lease'),
            outcome: RunOutcome.Failed,
            stopReason: RunStopReason.Error,
          },
        ])
      })

      it('stores nothing the agent said after the loss', async () => {
        await startForTicket().catch(() => undefined)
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
        const startHeldRun = () => startForTicket()
        await expect(startHeldRun()).rejects.toThrow(LeaseHeldError)
      })

      it('leaves no new run behind', async () => {
        await startForTicket().catch(() => undefined)
        const runRows = findRunRows()

        expect(runRows).toHaveLength(1)
      })
    })

    describe('when no run can start', () => {
      it.each([
        ['a stage that no agent works', 'review', StageAgentState.StageHasNoAgent],
        ['a stage the definition does not have', 'nowhere', StageAgentState.StageUnknown],
      ])('refuses %s', async (_description, ticketStageId, state) => {
        const startInStage = () => startForTicket({ ticket: { ...ticket, stageId: ticketStageId } })

        await expect(startInStage()).rejects.toThrow(
          expect.objectContaining({
            runStartFailure: {
              problem: RunStartProblem.StageAgentUnavailable,
              stageAgent: { state },
              stageId: ticketStageId,
            },
          })
        )
      })

      it('refuses a stage whose agent file the definition does not hold', async () => {
        const startWithoutFile = () =>
          startForTicket({ definition: { ...definition, agentFiles: {} } })

        await expect(startWithoutFile()).rejects.toThrow(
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
