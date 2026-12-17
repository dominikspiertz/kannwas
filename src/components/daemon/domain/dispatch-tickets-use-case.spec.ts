import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { YAML } from 'bun'
import { RunOutcome, RunStopReason, TicketStatus } from '../../../db'
import { advanceClock, freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { createTestBoard } from '../../board/domain/board.fixtures'
import { adoptConfig, loadDefinition } from '../../definition'
import {
  createTestAgent,
  createTestAgentFile,
  testProjectPrompt,
  testSystemPrompt,
} from '../../definition/domain/agent.fixtures'
import { createTestConfig } from '../../definition/domain/config.fixtures'
import * as Harness from '../../harness'
import { HarnessId } from '../../harness'
import { claimLease, createRun, findOpenRunsByTicketId } from '../../run'
import { createTestLease } from '../../run/data-access/lease.fixtures'
import { createTestRun } from '../../run/data-access/run.fixtures'
import { createTicket, findTicketById } from '../../ticket'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import { dispatchTickets } from './dispatch-tickets-use-case'
import type { CurrentRuns } from './dispatch-tickets-use-case.types'

const stageId = 'doing'
const defaultMaxFailures = 3
const pid = 4242
const projectDir = '/project'
const { signal } = new AbortController()
const turnResult: Awaited<ReturnType<typeof Harness.runAgent>> = {
  message: 'Done.',
  sessionId: 'session-1',
  stopReason: 'end_turn',
}

describe('dispatch-tickets-use-case', () => {
  describe('dispatchTickets', () => {
    const agent = createTestAgent({ harness: HarnessId.Opencode })
    const agentFile = createTestAgentFile(agent, 'You implement.')

    let now: number
    let db: ReturnType<typeof createDb>['db']
    let tempDir: ReturnType<typeof createDb>['tempDir']
    let board: ReturnType<typeof createTestBoard>
    let currentRuns: CurrentRuns
    let onRunClosed: ReturnType<typeof mock>
    let onRunError: ReturnType<typeof mock>
    let runAgentSpy: ReturnType<typeof spyOn<typeof Harness, 'runAgent'>>

    const adoptStages = (maxConcurrent = 2, maxFailures = defaultMaxFailures) =>
      adoptConfig(db, {
        agentFiles: [agentFile],
        configText: YAML.stringify({
          ...createTestConfig({
            stages: [
              { agent: agent.id, id: stageId, label: 'Doing' },
              { id: 'review', label: 'Review' },
            ],
          }),
          policy: { runs: { maxConcurrent, maxFailures } },
        }),
        now,
        projectPrompt: testProjectPrompt,
        systemPrompt: testSystemPrompt,
      })

    const dispatch = () => {
      const definition = loadDefinition(db)

      if (!definition) {
        throw new Error('The test did not adopt a definition.')
      }

      return dispatchTickets(db, {
        ...definition,
        board,
        currentRuns,
        now,
        onRunClosed,
        onRunError,
        pid,
        projectDir,
        signal,
      })
    }

    const createTicketInStage = (overrides = {}) =>
      createTicket(db, createTestTicket({ stageId, status: TicketStatus.None, ...overrides }))

    const createFailedRun = (
      ticketId: string,
      error: string,
      stopReason: RunStopReason = RunStopReason.Error
    ) =>
      createRun(
        db,
        createTestRun({
          closedAt: now,
          definitionHash: loadDefinitionHash(),
          error,
          outcome: RunOutcome.Failed,
          stageId,
          stopReason,
          ticketId,
        })
      )

    const loadDefinitionHash = () => {
      const definitionRow = db.$client
        .query<{ hash: string }, []>('select hash from definition')
        .get()

      return definitionRow?.hash ?? ''
    }

    const finishRuns = async () => {
      await Promise.all([...currentRuns.values()].map(({ promise }) => promise))
    }

    beforeEach(() => {
      now = freezeClock()
      ;({ db, tempDir } = createDb())
      board = createTestBoard()
      currentRuns = new Map()
      onRunClosed = mock()
      onRunError = mock()
      adoptStages()
      runAgentSpy = spyOn(Harness, 'runAgent').mockResolvedValue(turnResult)
    })

    afterEach(async () => {
      restoreClock()
      await destroyDb({ db, tempDir })
    })

    it('starts the agent of a ticket in a stage that has one', async () => {
      const ticket = createTicketInStage()

      const { startedTickets } = dispatch()
      await finishRuns()

      expect(startedTickets).toEqual([ticket])
    })

    it('asks the agent about the ticket', async () => {
      const ticket = createTicketInStage()

      dispatch()
      await finishRuns()

      expect(runAgentSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          prompts: [
            expect.stringContaining(`Work on ticket ${ticket.externalId}`),
            expect.any(String),
          ],
        })
      )
    })

    it('does not wait for the run', async () => {
      const { promise, resolve } = Promise.withResolvers<typeof turnResult>()
      runAgentSpy.mockReset().mockReturnValueOnce(promise)
      const ticket = createTicketInStage()

      dispatch()
      const openRuns = findOpenRunsByTicketId(db, ticket.id)
      resolve(turnResult)
      await finishRuns()

      expect(openRuns).toEqual([expect.objectContaining({ closedAt: null, ticketId: ticket.id })])
    })

    it('keeps the run in the current runs while it works', async () => {
      const { promise, resolve } = Promise.withResolvers<typeof turnResult>()
      runAgentSpy.mockReset().mockReturnValueOnce(promise)
      const ticket = createTicketInStage()

      dispatch()
      const isLive = currentRuns.has(ticket.id)
      resolve(turnResult)
      await finishRuns()

      expect(isLive).toBe(true)
    })

    it('removes the run from the current runs when it ends', async () => {
      const { promise, resolve } = Promise.withResolvers<typeof turnResult>()
      runAgentSpy.mockReset().mockReturnValueOnce(promise)
      const ticket = createTicketInStage()
      dispatch()

      resolve(turnResult)
      await finishRuns()
      const isLive = currentRuns.has(ticket.id)

      expect(isLive).toBe(false)
    })

    it('reports a run that ended', async () => {
      const ticket = createTicketInStage()

      dispatch()
      await finishRuns()

      expect(onRunClosed).toHaveBeenCalledWith(
        expect.objectContaining({ outcome: RunOutcome.Halted, ticketId: ticket.id })
      )
    })

    it('holds a ticket whose run ended without a verdict', async () => {
      const ticket = createTicketInStage()
      dispatch()
      await finishRuns()

      dispatch()
      const storedTicket = findTicketById(db, ticket.id)

      expect(storedTicket?.status).toBe(TicketStatus.AwaitingHuman)
    })

    it('does not start the agent again on a ticket whose run ended without a verdict', async () => {
      createTicketInStage()
      dispatch()
      await finishRuns()

      const { startedTickets } = dispatch()

      expect(startedTickets).toEqual([])
    })

    it('holds the ticket of a run that a person cancelled', async () => {
      runAgentSpy.mockReset().mockImplementationOnce(
        ({ signal: runSignal }) =>
          new Promise(resolve => {
            runSignal?.addEventListener('abort', () =>
              resolve({ ...turnResult, stopReason: 'cancelled' })
            )
          })
      )
      const ticket = createTicketInStage()
      dispatch()

      currentRuns.get(ticket.id)?.cancel()
      await finishRuns()
      const storedTicket = findTicketById(db, ticket.id)

      expect(storedTicket?.status).toBe(TicketStatus.AwaitingHuman)
    })

    it('writes a comment on the board when a person cancels the run', async () => {
      runAgentSpy.mockReset().mockImplementationOnce(
        ({ signal: runSignal }) =>
          new Promise(resolve => {
            runSignal?.addEventListener('abort', () =>
              resolve({ ...turnResult, stopReason: 'cancelled' })
            )
          })
      )
      const updateBoardTicket = spyOn(board, 'updateTicket')
      const ticket = createTicketInStage()
      dispatch()

      currentRuns.get(ticket.id)?.cancel()
      await finishRuns()

      expect(updateBoardTicket).toHaveBeenCalledWith(projectDir, {
        author: 'kannwas',
        comment: `Kannwas, stage ${stageId}: a person cancelled the run, so the ticket stays. A person decides what happens next.`,
        id: ticket.externalId,
      })
    })

    it('reports a run that threw', async () => {
      runAgentSpy.mockReset().mockRejectedValueOnce(new Error('The harness crashed.'))
      const ticket = createTicketInStage()

      dispatch()
      await finishRuns()

      expect(onRunError).toHaveBeenCalledWith(new Error('The harness crashed.'), ticket)
    })

    it('throws, instead of telling a start, when the run of a ticket cannot be written', () => {
      db.$client.run('alter table run rename column harness to adapter')
      createTicketInStage()

      expect(dispatch).toThrow('table run has no column named harness')
    })

    it('leaves the ticket of a run that threw errored', async () => {
      runAgentSpy.mockReset().mockRejectedValueOnce(new Error('The harness crashed.'))
      const ticket = createTicketInStage()

      dispatch()
      await finishRuns()
      const storedTicket = findTicketById(db, ticket.id)

      expect(storedTicket?.status).toBe(TicketStatus.Errored)
    })

    it('counts a turn that hit the timeout of the agent as a failure', async () => {
      const timeoutController = new AbortController()
      spyOn(AbortSignal, 'timeout').mockReturnValueOnce(timeoutController.signal)
      runAgentSpy.mockReset().mockImplementationOnce(() => {
        timeoutController.abort()

        return Promise.resolve({ ...turnResult, stopReason: 'cancelled' })
      })
      const ticket = createTicketInStage()

      dispatch()
      await finishRuns()
      const storedTicket = findTicketById(db, ticket.id)

      expect(storedTicket?.status).toBe(TicketStatus.Errored)
    })

    it('counts a turn that hit the timeout before a person cancelled it as a failure', async () => {
      const timeoutController = new AbortController()
      spyOn(AbortSignal, 'timeout').mockReturnValueOnce(timeoutController.signal)
      const ticket = createTicketInStage()
      runAgentSpy.mockReset().mockImplementationOnce(() => {
        timeoutController.abort()
        currentRuns.get(ticket.id)?.cancel()

        return Promise.resolve({ ...turnResult, stopReason: 'cancelled' })
      })

      dispatch()
      await finishRuns()
      const storedTicket = findTicketById(db, ticket.id)

      expect(storedTicket?.status).toBe(TicketStatus.Errored)
    })

    it('starts a ticket again after one failure', async () => {
      const ticket = createTicketInStage({ failureCount: 1, status: TicketStatus.Errored })
      createFailedRun(ticket.id, 'The model was not found.')

      const { startedTickets } = dispatch()
      await finishRuns()

      expect(startedTickets).toEqual([ticket])
    })

    it('stalls a ticket whose last two runs failed the same way', () => {
      const ticket = createTicketInStage({ failureCount: 2, status: TicketStatus.Errored })
      createFailedRun(ticket.id, 'The model was not found.')
      createFailedRun(ticket.id, 'The model was not found.')

      const { stalledTickets } = dispatch()
      const stalledTicketIds = stalledTickets.map(({ id }) => id)

      expect(stalledTicketIds).toEqual([ticket.id])
    })

    it('does not start a ticket whose last two runs failed the same way', () => {
      const ticket = createTicketInStage({ failureCount: 2, status: TicketStatus.Errored })
      createFailedRun(ticket.id, 'The model was not found.')
      createFailedRun(ticket.id, 'The model was not found.')

      const { startedTickets } = dispatch()

      expect(startedTickets).toEqual([])
    })

    it('stalls a ticket whose last two failures match, although a cancelled run came between', () => {
      const ticket = createTicketInStage({ failureCount: 2, status: TicketStatus.Errored })
      const createRunAt = (startedAt: number, outcome: RunOutcome, stopReason: RunStopReason) =>
        createRun(
          db,
          createTestRun({
            definitionHash: loadDefinitionHash(),
            outcome,
            stageId,
            startedAt,
            stopReason,
            ticketId: ticket.id,
          })
        )
      createRunAt(advanceClock(1), RunOutcome.Failed, RunStopReason.Interrupted)
      createRunAt(advanceClock(1), RunOutcome.Halted, RunStopReason.Cancelled)
      createRunAt(advanceClock(1), RunOutcome.Failed, RunStopReason.Interrupted)

      const { stalledTickets } = dispatch()
      const stalledTicketIds = stalledTickets.map(({ id }) => id)

      expect(stalledTicketIds).toEqual([ticket.id])
    })

    it('stalls a ticket that failed as often as the policy allows, with different stop reasons', () => {
      const ticket = createTicketInStage({
        failureCount: defaultMaxFailures,
        status: TicketStatus.Errored,
      })
      createFailedRun(ticket.id, 'Gone.', RunStopReason.Interrupted)
      createFailedRun(ticket.id, 'Gone.', RunStopReason.LeaseLost)
      createFailedRun(ticket.id, 'Gone.', RunStopReason.BoardUnavailable)

      const { stalledTickets } = dispatch()
      const stalledTicketIds = stalledTickets.map(({ id }) => id)

      expect(stalledTicketIds).toEqual([ticket.id])
    })

    it('stalls a ticket at the cap of the config', () => {
      now = advanceClock(1)
      adoptStages(2, 1)
      const ticket = createTicketInStage({ failureCount: 1, status: TicketStatus.Errored })
      createFailedRun(ticket.id, 'Gone.', RunStopReason.Interrupted)

      const { stalledTickets } = dispatch()
      const stalledTicketIds = stalledTickets.map(({ id }) => id)

      expect(stalledTicketIds).toEqual([ticket.id])
    })

    it('starts a ticket again that failed twice before a person freed it and once after', async () => {
      const ticket = createTicketInStage({ failureCount: 1, status: TicketStatus.Errored })
      createFailedRun(ticket.id, 'The model was not found.')
      createFailedRun(ticket.id, 'The model was not found.')

      const { startedTickets } = dispatch()
      await finishRuns()

      expect(startedTickets).toEqual([ticket])
    })

    it('says a stall once', () => {
      createTicketInStage({ status: TicketStatus.Stalled })

      const { stalledTickets } = dispatch()

      expect(stalledTickets).toEqual([])
    })

    it('records the stall on the ticket', () => {
      const ticket = createTicketInStage({ failureCount: 2, status: TicketStatus.Errored })
      createFailedRun(ticket.id, 'The model was not found.')
      createFailedRun(ticket.id, 'The model was not found.')

      dispatch()
      const storedTicket = findTicketById(db, ticket.id)

      expect(storedTicket?.status).toBe(TicketStatus.Stalled)
    })

    it('leaves a ticket in a stage without an agent alone', () => {
      createTicketInStage({ stageId: 'review' })

      const { startedTickets } = dispatch()

      expect(startedTickets).toEqual([])
    })

    it('leaves a ticket that was updated after the tick began alone', () => {
      createTicketInStage({ updatedAt: now + 1 })

      const { startedTickets } = dispatch()

      expect(startedTickets).toEqual([])
    })

    it('leaves a ticket that a run holds alone', () => {
      const ticket = createTicketInStage()
      const run = createRun(
        db,
        createTestRun({ definitionHash: loadDefinitionHash(), ticketId: ticket.id })
      )
      claimLease(db, createTestLease({ runId: run.id, ticketId: ticket.id }))

      const { startedTickets } = dispatch()

      expect(startedTickets).toEqual([])
    })

    it('starts no more runs than the policy allows at once', async () => {
      now = advanceClock(1)
      adoptStages(1)
      const firstTicket = createTicketInStage({ createdAt: 1 })
      createTicketInStage({ createdAt: 2 })

      const { startedTickets } = dispatch()
      await finishRuns()

      expect(startedTickets).toEqual([firstTicket])
    })

    it('still stalls a ticket while the daemon is at capacity', async () => {
      now = advanceClock(1)
      adoptStages(1)
      createTicketInStage({ createdAt: 1 })
      const stalling = createTicketInStage({
        createdAt: 2,
        failureCount: 2,
        status: TicketStatus.Errored,
      })
      createFailedRun(stalling.id, 'The model was not found.')
      createFailedRun(stalling.id, 'The model was not found.')

      const { stalledTickets } = dispatch()
      await finishRuns()
      const stalledTicketIds = stalledTickets.map(({ id }) => id)

      expect(stalledTicketIds).toEqual([stalling.id])
    })

    it('starts nothing when no stage has an agent', () => {
      const plainConfig = YAML.stringify(
        createTestConfig({ stages: [{ id: 'review', label: 'Review' }] })
      )
      adoptConfig(db, {
        agentFiles: [],
        configText: plainConfig,
        now: advanceClock(1),
        projectPrompt: testProjectPrompt,
        systemPrompt: testSystemPrompt,
      })
      createTicketInStage({ stageId: 'review' })

      const { startedTickets } = dispatch()

      expect(startedTickets).toEqual([])
    })
  })
})
