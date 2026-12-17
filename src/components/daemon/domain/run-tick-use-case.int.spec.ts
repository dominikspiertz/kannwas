import type { Mock } from 'bun:test'
import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { YAML } from 'bun'
import { RunStopReason, TicketStatus } from '../../../db'
import { convertDurationToMs, resolveAgentsDir, resolveInstanceDir } from '../../../shared/utils'
import { advanceClock, freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { createTestBoard, createTestBoardTicket } from '../../board/domain/board.fixtures'
import { AdoptionState, adoptDefinition, findCurrentDefinition } from '../../definition'
import { createTestDefinition } from '../../definition/data-access/definition.fixtures'
import {
  createTestAgent,
  createTestAgentFile,
  renderTestAgentFile,
} from '../../definition/domain/agent.fixtures'
import { createTestConfig } from '../../definition/domain/config.fixtures'
import { createEvent, findEventsByRunId } from '../../event'
import { createTestEvent } from '../../event/data-access/event.fixtures'
import * as Harness from '../../harness'
import { createRun, findRunById } from '../../run'
import { claimLease } from '../../run/data-access'
import { createTestLease } from '../../run/data-access/lease.fixtures'
import { createTestRun } from '../../run/data-access/run.fixtures'
import { createTicket, findTicketByExternalId } from '../../ticket'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import { DaemonProblem } from './daemon.types'
import type { CurrentRuns } from './dispatch-tickets-use-case.types'
import { runTick } from './run-tick-use-case'
import type { RunTickInput } from './run-tick-use-case.types'

type HarnessResult = Awaited<ReturnType<typeof Harness.runAgent>>

describe('run-tick-use-case', () => {
  const pid = 4242
  const { signal } = new AbortController()
  const config = createTestConfig()
  const [firstStage] = config.stages
  const configText = YAML.stringify(config)
  const passedTurn: HarnessResult = {
    message: '```json\n{ "verdict": "pass", "report": "Report.", "reason": "Because." }\n```',
    sessionId: 'session-1',
    stopReason: 'end_turn',
  }

  let now: number
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']
  let projectDir: string
  let currentRuns: CurrentRuns
  let onAdoption: Mock<RunTickInput['onAdoption']>

  const writeConfigFile = (text: string) =>
    Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, text)

  const tickOnBoard = (board: ReturnType<typeof createTestBoard>) =>
    runTick(db, {
      board,
      currentRuns,
      now,
      onAdoption,
      onRunClosed: mock(),
      onRunError: mock(),
      pid,
      projectDir,
      signal,
    })

  const tick = (tickets = [createTestBoardTicket({ status: firstStage?.label })]) =>
    tickOnBoard(createTestBoard({ tickets }))

  beforeEach(async () => {
    now = freezeClock()
    ;({ db, tempDir } = createDb())
    projectDir = createTempDir()
    currentRuns = new Map()
    onAdoption = mock()
    await writeConfigFile(configText)
  })

  afterEach(async () => {
    restoreClock()
    await destroyDb({ db, tempDir })
    await destroyTempDir(projectDir)
  })

  describe('runTick', () => {
    it('adopts the definition of the project files', async () => {
      await tick()

      expect(onAdoption).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ state: AdoptionState.Adopted })
      )
    })

    it('adopts a task that appeared on the board', async () => {
      const boardTicket = createTestBoardTicket({ status: firstStage?.label })

      await tick([boardTicket])
      const ticket = findTicketByExternalId(db, boardTicket.id)

      expect(ticket).toBeDefined()
    })

    it('adopts a task that appears on a later tick', async () => {
      const boardTicket = createTestBoardTicket({ status: firstStage?.label })
      await tick()

      await tick([boardTicket])
      const ticket = findTicketByExternalId(db, boardTicket.id)

      expect(ticket).toBeDefined()
    })

    it('says the definition is unchanged when the files did not change', async () => {
      await tick()

      await tick()

      expect(onAdoption).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ state: AdoptionState.Unchanged })
      )
    })

    it('adopts an agent file that a stage names after the config was edited', async () => {
      await tick()
      const agent = createTestAgent()
      const agentFile = createTestAgentFile(agent)
      await Bun.write(`${resolveAgentsDir(projectDir)}/${agentFile.fileName}`, agentFile.text)
      const [stage, ...otherStages] = config.stages
      await writeConfigFile(
        YAML.stringify({ ...config, stages: [{ ...stage, agent: agent.id }, ...otherStages] })
      )

      await tick()

      expect(onAdoption).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ state: AdoptionState.Adopted })
      )
    })

    it('keeps the current definition when an edit of the config is refused', async () => {
      await tick()
      const definition = findCurrentDefinition(db)
      await writeConfigFile('version: 1\n')

      await tick()
      const currentDefinition = findCurrentDefinition(db)

      expect(currentDefinition).toEqual(definition)
    })

    it('says that an edit of the config was refused', async () => {
      await tick()
      await writeConfigFile('version: 1\n')

      await tick()

      expect(onAdoption).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ state: AdoptionState.ConfigRefused })
      )
    })

    it('closes a run whose lease expired as stranded', async () => {
      await tick()
      const { hash } = findCurrentDefinition(db) ?? {}
      const ticket = createTicket(db, createTestTicket())
      const run = createRun(db, createTestRun({ definitionHash: hash, ticketId: ticket.id }))
      claimLease(db, createTestLease({ expiresAt: now - 1, runId: run.id, ticketId: ticket.id }))

      const { strandedRuns } = await tick()

      expect(strandedRuns).toMatchObject([{ id: run.id, stopReason: RunStopReason.Stranded }])
    })

    it('leaves the expired lease of a run that works in this process', async () => {
      await tick()
      const { hash } = findCurrentDefinition(db) ?? {}
      const ticket = createTicket(db, createTestTicket())
      const run = createRun(db, createTestRun({ definitionHash: hash, ticketId: ticket.id }))
      claimLease(db, createTestLease({ expiresAt: now - 1, runId: run.id, ticketId: ticket.id }))
      currentRuns.set(ticket.id, { cancel: () => undefined, promise: Promise.resolve() })

      await tick()
      const storedRun = findRunById(db, run.id)

      expect(storedRun?.closedAt).toBeNull()
    })

    it('does not start the agent of the stage a question routed the ticket to', async () => {
      const agent = createTestAgent()
      const agentFile = createTestAgentFile(agent)
      await Bun.write(`${resolveAgentsDir(projectDir)}/${agentFile.fileName}`, agentFile.text)
      const stages = [
        { agent: agent.id, id: 'plan', label: 'Plan' },
        { agent: agent.id, id: 'build', label: 'Build' },
      ]
      await writeConfigFile(YAML.stringify({ ...config, stages }))
      spyOn(Harness, 'runAgent').mockResolvedValueOnce({
        message:
          '```json\n{ "verdict": "question", "report": "Report.", "reason": "Because.", "route_to": "build" }\n```',
        sessionId: 'session-1',
        stopReason: 'end_turn',
      })
      const boardTicket = createTestBoardTicket({ status: 'Plan' })
      await tick([boardTicket])
      await Promise.all([...currentRuns.values()].map(({ promise }) => promise))

      const { dispatch } = await tick([{ ...boardTicket, status: 'Build' }])

      expect(dispatch.startedTickets).toEqual([])
    })

    describe('when a run passes while the tick reads the board', () => {
      const boardTicket = createTestBoardTicket({ status: 'Plan' })

      const finishRuns = async () => {
        await Promise.all([...currentRuns.values()].map(({ promise }) => promise))
      }

      const tickWhileRunPasses = async () => {
        const board = createTestBoard({ tickets: [boardTicket] })
        const { promise, resolve } = Promise.withResolvers<HarnessResult>()
        spyOn(Harness, 'runAgent').mockReturnValueOnce(promise)
        await tickOnBoard(board)

        spyOn(board, 'snapshot').mockImplementationOnce(async () => {
          now = advanceClock(1)
          resolve(passedTurn)
          await finishRuns()

          return [boardTicket]
        })

        return await tickOnBoard(board)
      }

      beforeEach(async () => {
        spyOn(Harness, 'runAgent').mockResolvedValue(passedTurn)
        const agent = createTestAgent()
        const agentFile = createTestAgentFile(agent)
        await Bun.write(`${resolveAgentsDir(projectDir)}/${agentFile.fileName}`, agentFile.text)

        const stages = [
          { agent: agent.id, id: 'plan', label: 'Plan' },
          { agent: agent.id, id: 'build', label: 'Build' },
          { id: 'done', label: 'Done' },
        ]

        await writeConfigFile(YAML.stringify({ ...config, stages }))
      })

      it('does not start the agent of the next stage', async () => {
        const { dispatch } = await tickWhileRunPasses()
        expect(dispatch.startedTickets).toEqual([])
      })

      it('starts the agent of the next stage on the next tick', async () => {
        await tickWhileRunPasses()

        const { dispatch } = await tick([{ ...boardTicket, status: 'Build' }])
        await finishRuns()

        expect(dispatch.startedTickets).toMatchObject([
          { externalId: boardTicket.id, stageId: 'build' },
        ])
      })

      it('still starts an agent when a person moves the ticket back before the next tick', async () => {
        await tickWhileRunPasses()

        const { dispatch } = await tick([boardTicket])
        await finishRuns()

        expect(dispatch.startedTickets).toMatchObject([{ externalId: boardTicket.id }])
      })
    })

    describe('when this version cannot read the stored agent of one stage', () => {
      const unreadableAgent = createTestAgent()
      const readableAgent = createTestAgent()
      const readableAgentFile = createTestAgentFile(readableAgent)
      const unreadableFileName = `${unreadableAgent.id}.md`
      // A key an older version allowed in an agent file.
      const unreadableText = renderTestAgentFile({ ...unreadableAgent, maxTurns: 10 })

      const stagesText = YAML.stringify({
        ...config,
        stages: [
          { agent: unreadableAgent.id, id: 'plan', label: 'Plan' },
          { agent: readableAgent.id, id: 'build', label: 'Build' },
        ],
      })

      const planTicket = createTestBoardTicket({ status: 'Plan' })
      const buildTicket = createTestBoardTicket({ status: 'Build' })

      const tickBothStages = async () => {
        const runTickResult = await tick([planTicket, buildTicket])
        await Promise.all([...currentRuns.values()].map(({ promise }) => promise))

        return runTickResult
      }

      beforeEach(async () => {
        spyOn(Harness, 'runAgent').mockResolvedValue(passedTurn)
        const agentsDir = resolveAgentsDir(projectDir)
        await Bun.write(`${agentsDir}/${unreadableFileName}`, unreadableText)
        await Bun.write(`${agentsDir}/${readableAgentFile.fileName}`, readableAgentFile.text)
        await writeConfigFile(stagesText)

        adoptDefinition(
          db,
          createTestDefinition({
            agentFiles: {
              [readableAgentFile.fileName]: readableAgentFile.text,
              [unreadableFileName]: unreadableText,
            },
            configFile: stagesText,
          })
        )
      })

      it('starts the agent of the other stage', async () => {
        const { dispatch } = await tickBothStages()
        expect(dispatch.startedTickets).toMatchObject([{ externalId: buildTicket.id }])
      })

      it('leaves the ticket of that stage as it was', async () => {
        await tickBothStages()
        const ticket = findTicketByExternalId(db, planTicket.id)

        expect(ticket).toMatchObject({ failureCount: 0, status: TicketStatus.None })
      })
    })

    it('removes an event older than the config keeps events', async () => {
      await writeConfigFile(YAML.stringify({ ...config, policy: { retention: { events: '1h' } } }))
      await tick()
      const { hash } = findCurrentDefinition(db) ?? {}
      const ticket = createTicket(db, createTestTicket())
      const run = createRun(
        db,
        createTestRun({ closedAt: now, definitionHash: hash, ticketId: ticket.id })
      )
      createEvent(db, createTestEvent({ at: now - convertDurationToMs('2h'), runId: run.id }))

      await tick()
      const eventsByRunId = findEventsByRunId(db, run.id)

      expect(eventsByRunId).toEqual([])
    })

    it('stops when no definition could be adopted', async () => {
      await writeConfigFile('version: 1\n')

      const tickWithoutDefinition = tick()

      await expect(tickWithoutDefinition).rejects.toThrow(
        expect.objectContaining({
          unavailableDaemon: { problem: DaemonProblem.NoDefinition },
        })
      )
    })
  })
})
