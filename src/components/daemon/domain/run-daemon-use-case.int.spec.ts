import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { YAML } from 'bun'
import * as Db from '../../../db'
import { closeStore, openStore, RunOutcome, RunStopReason, TicketStatus } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import { resolveAgentsDir, resolveInstanceDir } from '../../../shared/utils'
import { advanceClock, freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import type { BoardTicket } from '../../board'
import * as Board from '../../board'
import { BoardSourceState, BoardUnavailableError } from '../../board'
import { createTestBoard, createTestBoardTicket } from '../../board/domain/board.fixtures'
import {
  adoptDefinition,
  configSchema,
  findCurrentDefinition,
  InvalidConfigError,
  initProject,
} from '../../definition'
import { createTestDefinition } from '../../definition/data-access/definition.fixtures'
import {
  createTestAgent,
  createTestAgentFile,
  renderTestAgentFile,
} from '../../definition/domain/agent.fixtures'
import { createTestConfig } from '../../definition/domain/config.fixtures'
import * as Harness from '../../harness'
import { HarnessId } from '../../harness'
import { claimLease, createRun } from '../../run'
import { createTestLease } from '../../run/data-access/lease.fixtures'
import { createTestRun } from '../../run/data-access/run.fixtures'
import { createTicket, findTicketByExternalId } from '../../ticket'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import * as DaemonDataAccess from '../data-access'
import { claimDaemon, findDaemon, releaseDaemon } from '../data-access'
import { createTestDaemon } from '../data-access/daemon.fixtures'
import { DaemonProblem } from './daemon.types'
import * as RenewDaemonLock from './renew-daemon-lock-use-case'
import { runDaemon } from './run-daemon-use-case'
import { RunDaemonState } from './run-daemon-use-case.types'
import type { Notice } from './tick-notice-service.types'
import { NoticeLevel } from './tick-notice-service.types'

describe('run-daemon-use-case', () => {
  const { stages } = createTestConfig()
  const statuses = stages.map(({ label }) => label)
  const [firstStatus] = statuses
  const tickCount = 3
  const msTickInterval = 1000
  const msWakeInterval = 250

  let projectDir: FilePath
  let controller: AbortController
  let onNotice: (notice: Notice) => void

  const stopAfterThisTick = (tickets: BoardTicket[] = []) => {
    controller.abort()

    return Promise.resolve(tickets)
  }

  const stopAfterFailedTick = (error: Error) => {
    controller.abort()

    return Promise.reject(error)
  }

  const createBoard = () => createTestBoard({ source: { state: BoardSourceState.Found, statuses } })

  const useBoard = (board: ReturnType<typeof createBoard>) =>
    // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
    spyOn(Board, 'findBoardByName').mockReturnValueOnce(board)

  const otherPid = process.ppid
  const msLockTtl = 60_000

  // Replaces whoever holds the lock with a daemon of another process.
  const holdLockAsOtherDaemon = () => {
    const store = openStore(projectDir)
    releaseDaemon(store, process.pid)
    claimDaemon(
      store,
      createTestDaemon({
        expiresAt: Date.now() + msLockTtl,
        lastHeartbeat: Date.now(),
        pid: otherPid,
      })
    )
    closeStore(store)
  }

  const findLockHolder = () => {
    const store = openStore(projectDir)
    const daemon = findDaemon(store)
    closeStore(store)

    return daemon
  }

  beforeEach(async () => {
    const now = freezeClock()
    projectDir = createTempDir()
    controller = new AbortController()
    onNotice = mock()
    spyOn(Bun, 'sleep').mockImplementation(() => {
      advanceClock(msWakeInterval)

      return Promise.resolve()
    })
    await initProject({ chooseBoard: async () => createBoard(), now, projectDir })
  })

  afterEach(async () => {
    restoreClock()
    await destroyTempDir(projectDir)
  })

  describe('runDaemon', () => {
    it('adopts a task that is on the board', async () => {
      const board = createBoard()
      const boardTicket = createTestBoardTicket({ status: firstStatus })
      spyOn(board, 'snapshot').mockImplementationOnce(() => stopAfterThisTick([boardTicket]))
      useBoard(board)

      await runDaemon({ onNotice, projectDir, signal: controller.signal })

      const store = openStore(projectDir)
      const ticket = findTicketByExternalId(store, boardTicket.id)
      closeStore(store)

      expect(ticket).toBeDefined()
    })

    it('applies the pending migrations to the store', async () => {
      const board = createBoard()
      spyOn(board, 'snapshot').mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)
      const migrateStoreSpy = spyOn(Db, 'migrateStore')

      await runDaemon({ onNotice, projectDir, signal: controller.signal })

      expect(migrateStoreSpy).toHaveBeenNthCalledWith(1, expect.anything())
    })

    it('applies the pending migrations only once', async () => {
      const board = createBoard()
      spyOn(board, 'snapshot').mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)
      const migrateStoreSpy = spyOn(Db, 'migrateStore')

      await runDaemon({ onNotice, projectDir, signal: controller.signal })

      expect(migrateStoreSpy).not.toHaveBeenNthCalledWith(2, expect.anything())
    })

    it('ticks until the signal aborts', async () => {
      const board = createBoard()
      const snapshot = spyOn(board, 'snapshot')
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)

      await runDaemon({ onNotice, projectDir, signal: controller.signal })

      expect(snapshot).toHaveBeenNthCalledWith(tickCount, projectDir)
    })

    it('waits the tick interval between two ticks', async () => {
      const board = createBoard()
      let firstTickAt = 0
      let secondTickAt = 0
      spyOn(board, 'snapshot')
        .mockImplementationOnce(() => {
          firstTickAt = Date.now()

          return Promise.resolve([])
        })
        .mockImplementationOnce(() => {
          secondTickAt = Date.now()

          return stopAfterThisTick()
        })
      useBoard(board)

      await runDaemon({ onNotice, projectDir, signal: controller.signal })
      const msBetweenTicks = secondTickAt - firstTickAt

      expect(msBetweenTicks).toBe(msTickInterval)
    })

    it('stops during the wait without another tick', async () => {
      const board = createBoard()
      const snapshot = spyOn(board, 'snapshot').mockResolvedValueOnce([])
      spyOn(Bun, 'sleep').mockImplementationOnce(() => {
        controller.abort()

        return Promise.resolve()
      })
      useBoard(board)

      await runDaemon({ onNotice, projectDir, signal: controller.signal })

      expect(snapshot).not.toHaveBeenNthCalledWith(2, projectDir)
    })

    it('tells it when the store is busy as the daemon stops', async () => {
      const board = createBoard()
      spyOn(board, 'snapshot').mockImplementationOnce(() => stopAfterThisTick())
      spyOn(DaemonDataAccess, 'releaseDaemon').mockImplementationOnce(() => {
        throw new Error('database is locked')
      })
      useBoard(board)

      await runDaemon({ onNotice, projectDir, signal: controller.signal })

      expect(onNotice).toHaveBeenCalledWith({
        level: NoticeLevel.Warn,
        message:
          'Could not release the lock: database is locked. The next "kannwas up" takes it over.',
      })
    })

    it('still stops when the store is busy as the daemon stops', async () => {
      const board = createBoard()
      spyOn(board, 'snapshot').mockImplementationOnce(() => stopAfterThisTick())
      spyOn(DaemonDataAccess, 'releaseDaemon').mockImplementationOnce(() => {
        throw new Error('database is locked')
      })
      useBoard(board)

      const daemon = runDaemon({ onNotice, projectDir, signal: controller.signal })

      await expect(daemon).resolves.toEqual({ state: RunDaemonState.Stopped })
    })

    it('keeps ticking after a tick fails', async () => {
      const board = createBoard()
      const snapshot = spyOn(board, 'snapshot')
        .mockRejectedValueOnce(new Error('backlog failed'))
        .mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)

      await runDaemon({ onNotice, projectDir, signal: controller.signal })

      expect(snapshot).toHaveBeenNthCalledWith(2, projectDir)
    })

    it('reports the error of a tick that failed', async () => {
      const board = createBoard()
      const error = new Error('backlog failed')
      spyOn(board, 'snapshot')
        .mockRejectedValueOnce(error)
        .mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)

      await runDaemon({ onNotice, projectDir, signal: controller.signal })

      expect(onNotice).toHaveBeenCalledWith({
        level: NoticeLevel.Error,
        message: 'A tick failed: backlog failed. The daemon keeps running and ticks again.',
      })
    })

    it('goes on when the store is busy while it renews its lock', async () => {
      const board = createBoard()
      spyOn(RenewDaemonLock, 'renewDaemonLock').mockImplementationOnce(() => {
        throw new Error('database is locked')
      })
      spyOn(board, 'snapshot').mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)

      await runDaemon({ onNotice, projectDir, signal: controller.signal })

      expect(onNotice).toHaveBeenCalledWith({
        level: NoticeLevel.Error,
        message: 'A tick failed: database is locked. The daemon keeps running and ticks again.',
      })
    })

    describe('when ticks fail the same way', () => {
      const backlogFailedNotice: Notice = {
        level: NoticeLevel.Error,
        message: 'A tick failed: backlog failed. The daemon keeps running and ticks again.',
      }

      it('tells first that it is ready, before two ticks that fail the same way', async () => {
        const board = createBoard()
        spyOn(board, 'snapshot')
          .mockRejectedValueOnce(new Error('backlog failed'))
          .mockImplementationOnce(() => stopAfterFailedTick(new Error('backlog failed')))
        useBoard(board)

        await runDaemon({ onNotice, projectDir, signal: controller.signal })

        expect(onNotice).toHaveBeenNthCalledWith(1, {
          level: NoticeLevel.Info,
          message: `Watching the board of ${projectDir}. Press Ctrl-C to stop.`,
        })
      })

      it('tells the failure of the first of two ticks that fail the same way', async () => {
        const board = createBoard()
        spyOn(board, 'snapshot')
          .mockRejectedValueOnce(new Error('backlog failed'))
          .mockImplementationOnce(() => stopAfterFailedTick(new Error('backlog failed')))
        useBoard(board)

        await runDaemon({ onNotice, projectDir, signal: controller.signal })

        expect(onNotice).toHaveBeenNthCalledWith(2, backlogFailedNotice)
      })

      it('tells a tick that fails the same way once', async () => {
        // The notice that it is ready, and the failure once.
        const noticeCount = 2
        const board = createBoard()
        spyOn(board, 'snapshot')
          .mockRejectedValueOnce(new Error('backlog failed'))
          .mockImplementationOnce(() => stopAfterFailedTick(new Error('backlog failed')))
        useBoard(board)

        await runDaemon({ onNotice, projectDir, signal: controller.signal })

        expect(onNotice).not.toHaveBeenNthCalledWith(noticeCount + 1, expect.anything())
      })

      it('tells first that it is ready, before a failure that comes back after a tick that succeeded', async () => {
        const board = createBoard()
        spyOn(board, 'snapshot')
          .mockRejectedValueOnce(new Error('backlog failed'))
          .mockRejectedValueOnce(new Error('backlog failed'))
          .mockResolvedValueOnce([])
          .mockImplementationOnce(() => stopAfterFailedTick(new Error('backlog failed')))
        useBoard(board)

        await runDaemon({ onNotice, projectDir, signal: controller.signal })

        expect(onNotice).toHaveBeenNthCalledWith(1, {
          level: NoticeLevel.Info,
          message: `Watching the board of ${projectDir}. Press Ctrl-C to stop.`,
        })
      })

      it('tells the failure of the first tick, before a tick that succeeded', async () => {
        const board = createBoard()
        spyOn(board, 'snapshot')
          .mockRejectedValueOnce(new Error('backlog failed'))
          .mockRejectedValueOnce(new Error('backlog failed'))
          .mockResolvedValueOnce([])
          .mockImplementationOnce(() => stopAfterFailedTick(new Error('backlog failed')))
        useBoard(board)

        await runDaemon({ onNotice, projectDir, signal: controller.signal })

        expect(onNotice).toHaveBeenNthCalledWith(2, backlogFailedNotice)
      })

      it('tells a failure again when it comes back after a tick that succeeded', async () => {
        // The notice that it is ready, and the failure twice: once, and again after the tick that
        // succeeded. The failure of the tick between is not told, so the third notice is the
        // failure that came back.
        const noticeCount = 3
        const board = createBoard()
        spyOn(board, 'snapshot')
          .mockRejectedValueOnce(new Error('backlog failed'))
          .mockRejectedValueOnce(new Error('backlog failed'))
          .mockResolvedValueOnce([])
          .mockImplementationOnce(() => stopAfterFailedTick(new Error('backlog failed')))
        useBoard(board)

        await runDaemon({ onNotice, projectDir, signal: controller.signal })

        expect(onNotice).toHaveBeenNthCalledWith(noticeCount, backlogFailedNotice)
      })

      it('tells nothing more than the failure that came back after a tick that succeeded', async () => {
        const noticeCount = 3
        const board = createBoard()
        spyOn(board, 'snapshot')
          .mockRejectedValueOnce(new Error('backlog failed'))
          .mockRejectedValueOnce(new Error('backlog failed'))
          .mockResolvedValueOnce([])
          .mockImplementationOnce(() => stopAfterFailedTick(new Error('backlog failed')))
        useBoard(board)

        await runDaemon({ onNotice, projectDir, signal: controller.signal })

        expect(onNotice).not.toHaveBeenNthCalledWith(noticeCount + 1, expect.anything())
      })
    })

    it('waits the tick interval after a tick that failed', async () => {
      const board = createBoard()
      let firstTickAt = 0
      let secondTickAt = 0
      spyOn(board, 'snapshot')
        .mockImplementationOnce(() => {
          firstTickAt = Date.now()

          return Promise.reject(new Error('backlog failed'))
        })
        .mockImplementationOnce(() => {
          secondTickAt = Date.now()

          return stopAfterThisTick()
        })
      useBoard(board)

      await runDaemon({ onNotice, projectDir, signal: controller.signal })
      const msBetweenTicks = secondTickAt - firstTickAt

      expect(msBetweenTicks).toBe(msTickInterval)
    })

    it('says it is ready before the first tick', async () => {
      const board = createBoard()
      spyOn(board, 'snapshot').mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)

      await runDaemon({ onNotice, projectDir, signal: controller.signal })

      expect(onNotice).toHaveBeenNthCalledWith(1, {
        level: NoticeLevel.Info,
        message: `Watching the board of ${projectDir}. Press Ctrl-C to stop.`,
      })
    })

    it('holds the lock while it ticks', async () => {
      const board = createBoard()
      let lockHolder: ReturnType<typeof findLockHolder>
      spyOn(board, 'snapshot').mockImplementationOnce(() => {
        lockHolder = findLockHolder()

        return stopAfterThisTick()
      })
      useBoard(board)

      await runDaemon({ onNotice, projectDir, signal: controller.signal })

      expect(lockHolder).toMatchObject({ pid: process.pid })
    })

    it('frees the lock when it stops', async () => {
      const board = createBoard()
      spyOn(board, 'snapshot').mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)

      await runDaemon({ onNotice, projectDir, signal: controller.signal })
      const lockHolder = findLockHolder()

      expect(lockHolder).toBeUndefined()
    })

    it('says it stopped when the signal aborts', async () => {
      const board = createBoard()
      spyOn(board, 'snapshot').mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)

      const runDaemonResult = await runDaemon({
        onNotice,
        projectDir,
        signal: controller.signal,
      })

      expect(runDaemonResult).toEqual({ state: RunDaemonState.Stopped })
    })

    it('answers with the daemon that runs when another one holds the lock', async () => {
      useBoard(createBoard())
      holdLockAsOtherDaemon()

      const runDaemonResult = await runDaemon({
        onNotice,
        projectDir,
        signal: controller.signal,
      })

      expect(runDaemonResult).toMatchObject({
        daemon: { pid: otherPid },
        state: RunDaemonState.AlreadyRunning,
      })
    })

    it('does not tick when another daemon holds the lock', async () => {
      const board = createBoard()
      const snapshot = spyOn(board, 'snapshot')
      useBoard(board)
      holdLockAsOtherDaemon()

      await runDaemon({ onNotice, projectDir, signal: controller.signal })

      expect(snapshot).not.toHaveBeenCalled()
    })

    it('leaves the lock with the daemon that holds it', async () => {
      useBoard(createBoard())
      holdLockAsOtherDaemon()

      await runDaemon({ onNotice, projectDir, signal: controller.signal })
      const lockHolder = findLockHolder()

      expect(lockHolder).toMatchObject({ pid: otherPid })
    })

    it('stays quiet when another daemon holds the lock', async () => {
      useBoard(createBoard())
      holdLockAsOtherDaemon()

      await runDaemon({ onNotice, projectDir, signal: controller.signal })

      expect(onNotice).not.toHaveBeenCalled()
    })

    it('stops when another daemon took the lock over', async () => {
      const board = createBoard()
      spyOn(board, 'snapshot').mockImplementationOnce(() => {
        holdLockAsOtherDaemon()

        return Promise.resolve([])
      })
      useBoard(board)

      const daemon = runDaemon({ onNotice, projectDir, signal: controller.signal })

      await expect(daemon).rejects.toThrow(
        expect.objectContaining({ unavailableDaemon: { problem: DaemonProblem.LockLost } })
      )
    })

    describe('with an agent in the first stage', () => {
      const agent = createTestAgent({ harness: HarnessId.Opencode })
      const turnResult: Awaited<ReturnType<typeof Harness.runAgent>> = {
        message: 'Done.',
        sessionId: 'session-1',
        stopReason: 'end_turn',
      }

      const findRunStates = () => {
        const store = openStore(projectDir)
        const states = store.$client
          .query<{ outcome: string; status: string; stopReason: string }, []>(
            'select run.outcome as outcome, run.stop_reason as stopReason, ticket.status as status from run join ticket on ticket.id = run.ticket_id'
          )
          .all()
        closeStore(store)

        return states
      }

      beforeEach(async () => {
        const configPath = `${resolveInstanceDir(projectDir)}/config.yaml`
        const config = configSchema.parse(YAML.parse(await Bun.file(configPath).text()))
        const [firstStage, ...otherStages] = config.stages
        const agentFile = createTestAgentFile(agent, 'You implement.')
        await Bun.write(
          configPath,
          YAML.stringify({
            ...config,
            harnesses: Object.values(HarnessId).map(id => ({ id })),
            stages: [{ ...firstStage, agent: agent.id }, ...otherStages],
          })
        )
        await Bun.write(`${resolveAgentsDir(projectDir)}/${agentFile.fileName}`, agentFile.text)
      })

      const useBoardTickets = (tickets: BoardTicket[]) => {
        const board = createBoard()
        spyOn(board, 'snapshot')
          .mockResolvedValueOnce(tickets)
          .mockImplementationOnce(() => stopAfterThisTick(tickets))
        useBoard(board)
      }

      it('adopts the agent file that was added after init', async () => {
        useBoardTickets([])

        await runDaemon({ onNotice, projectDir, signal: controller.signal })

        const store = openStore(projectDir)
        const definition = findCurrentDefinition(store)
        closeStore(store)
        const agentFileNames = Object.keys(definition?.agentFiles ?? {})

        expect(agentFileNames).toEqual([`${agent.id}.md`])
      })

      it('starts the agent on a ticket that lands in the stage, and reports the run', async () => {
        spyOn(Harness, 'runAgent').mockResolvedValueOnce(turnResult)
        useBoardTickets([createTestBoardTicket({ status: firstStatus })])

        await runDaemon({ onNotice, projectDir, signal: controller.signal })

        expect(onNotice).toHaveBeenCalledWith({
          level: NoticeLevel.Info,
          message: expect.stringContaining('ended: halted, end_turn.'),
        })
      })

      it('starts the agent of the stage on a ticket that lands in it', async () => {
        const runAgentSpy = spyOn(Harness, 'runAgent').mockResolvedValueOnce(turnResult)
        useBoardTickets([createTestBoardTicket({ status: firstStatus })])

        await runDaemon({ onNotice, projectDir, signal: controller.signal })

        expect(runAgentSpy).toHaveBeenNthCalledWith(
          1,
          expect.objectContaining({ agent: expect.objectContaining({ id: agent.id }), projectDir })
        )
      })

      it('starts the agent on a ticket once, not on every tick', async () => {
        const runAgentSpy = spyOn(Harness, 'runAgent').mockResolvedValueOnce(turnResult)
        useBoardTickets([createTestBoardTicket({ status: firstStatus })])

        await runDaemon({ onNotice, projectDir, signal: controller.signal })

        expect(runAgentSpy).not.toHaveBeenNthCalledWith(2, expect.anything())
      })

      it('holds the ticket after a run that ended without a verdict', async () => {
        spyOn(Harness, 'runAgent').mockResolvedValueOnce(turnResult)
        useBoardTickets([createTestBoardTicket({ status: firstStatus })])

        await runDaemon({ onNotice, projectDir, signal: controller.signal })
        const runStates = findRunStates()

        expect(runStates).toEqual([
          {
            outcome: RunOutcome.Halted,
            status: TicketStatus.AwaitingHuman,
            stopReason: RunStopReason.EndTurn,
          },
        ])
      })

      it('cancels a run that is still working when the daemon stops, and waits for it', async () => {
        spyOn(Harness, 'runAgent').mockImplementationOnce(
          ({ signal }) =>
            new Promise(resolve => {
              signal.addEventListener('abort', () =>
                resolve({ ...turnResult, stopReason: 'cancelled' })
              )
            })
        )
        useBoardTickets([createTestBoardTicket({ status: firstStatus })])

        await runDaemon({ onNotice, projectDir, signal: controller.signal })
        const runStates = findRunStates()

        expect(runStates).toEqual([
          {
            outcome: RunOutcome.Halted,
            status: TicketStatus.None,
            stopReason: RunStopReason.Cancelled,
          },
        ])
      })

      it('reports a run that threw', async () => {
        spyOn(Harness, 'runAgent').mockRejectedValueOnce(new Error('The harness crashed.'))
        useBoardTickets([createTestBoardTicket({ status: firstStatus })])

        await runDaemon({ onNotice, projectDir, signal: controller.signal })

        expect(onNotice).toHaveBeenCalledWith({
          level: NoticeLevel.Error,
          message: expect.stringContaining('failed: The harness crashed.'),
        })
      })

      describe('when the agent file has one problem, then another', () => {
        const agentFilePath = () => `${resolveAgentsDir(projectDir)}/${agent.id}.md`

        beforeEach(async () => {
          await Bun.write(agentFilePath(), renderTestAgentFile({ ...agent, timeout: 60 }))
          const board = createBoard()
          spyOn(board, 'snapshot')
            .mockImplementationOnce(async () => {
              await Bun.write(agentFilePath(), renderTestAgentFile({ ...agent, harness: 'codex' }))

              return []
            })
            .mockImplementationOnce(() => stopAfterThisTick())
          useBoard(board)
        })

        it('tells the first problem', async () => {
          await runDaemon({ onNotice, projectDir, signal: controller.signal })

          expect(onNotice).toHaveBeenNthCalledWith(2, {
            level: NoticeLevel.Warn,
            message: `Kept the current definition. The agent files cannot be used: ${agent.id}.md is not a valid agent file (timeout: Invalid input: expected string, received number).`,
          })
        })

        it('tells the second problem', async () => {
          // The notice that it is ready, the first problem, and the second.
          const noticeCount = 3
          await runDaemon({ onNotice, projectDir, signal: controller.signal })

          expect(onNotice).toHaveBeenNthCalledWith(noticeCount, {
            level: NoticeLevel.Warn,
            message: `Kept the current definition. The agent files cannot be used: ${agent.id}.md is not a valid agent file (harness: Expected one of the harnesses: claude-code, opencode).`,
          })
        })
      })

      describe('when the agent file is refused on a tick that fails after it', () => {
        beforeEach(async () => {
          await Bun.write(
            `${resolveAgentsDir(projectDir)}/${agent.id}.md`,
            renderTestAgentFile({ ...agent, timeout: 60 })
          )

          const board = createBoard()

          spyOn(board, 'snapshot').mockImplementationOnce(() =>
            stopAfterFailedTick(new Error('backlog failed'))
          )

          useBoard(board)
        })

        it('tells the refusal', async () => {
          await runDaemon({ onNotice, projectDir, signal: controller.signal })

          expect(onNotice).toHaveBeenNthCalledWith(2, {
            level: NoticeLevel.Warn,
            message: `Kept the current definition. The agent files cannot be used: ${agent.id}.md is not a valid agent file (timeout: Invalid input: expected string, received number).`,
          })
        })
      })

      describe('when an older version adopted an agent file that this one cannot read', () => {
        // A key an older version allowed in an agent file.
        const unreadableText = renderTestAgentFile({ ...agent, maxTurns: 10 })

        beforeEach(async () => {
          await Bun.write(`${resolveAgentsDir(projectDir)}/${agent.id}.md`, unreadableText)
          const configFile = await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).text()
          // The older version adopted after init.
          const adoptedAt = advanceClock(1)
          const store = openStore(projectDir)

          adoptDefinition(
            store,
            createTestDefinition({
              adoptedAt,
              agentFiles: { [`${agent.id}.md`]: unreadableText },
              configFile,
            })
          )

          closeStore(store)
          useBoardTickets([createTestBoardTicket({ status: firstStatus })])
        })

        it('tells why the definition is kept', async () => {
          await runDaemon({ onNotice, projectDir, signal: controller.signal })

          expect(onNotice).toHaveBeenNthCalledWith(2, {
            level: NoticeLevel.Warn,
            message: `Kept the current definition. The agent files cannot be used: ${agent.id}.md is not a valid agent file (Unrecognized key: "maxTurns").`,
          })
        })

        it('tells it once over two ticks, and no failed tick', async () => {
          // The notice that it is ready, and the refusal.
          const noticeCount = 2

          await runDaemon({ onNotice, projectDir, signal: controller.signal })

          expect(onNotice).not.toHaveBeenNthCalledWith(noticeCount + 1, expect.anything())
        })
      })

      describe('when the store has a run table of an older binary', () => {
        beforeEach(() => {
          // The first tick adopts after init, not in the same millisecond.
          advanceClock(1)
          const store = openStore(projectDir)
          store.$client.run('alter table run rename column harness to adapter')
          closeStore(store)
        })

        it('tells that the run cannot be written', async () => {
          // After the notice that it is ready, and the adoption.
          const noticeCount = 3
          useBoardTickets([createTestBoardTicket({ status: firstStatus })])

          await runDaemon({ onNotice, projectDir, signal: controller.signal })

          expect(onNotice).toHaveBeenNthCalledWith(noticeCount, {
            level: NoticeLevel.Error,
            message:
              'A tick failed: table run has no column named harness. The daemon keeps running and ticks again.',
          })
        })

        it('tells it once over two ticks, and never that the agent started', async () => {
          // The notice that it is ready, the adoption, and the failure once.
          const noticeCount = 3
          useBoardTickets([createTestBoardTicket({ status: firstStatus })])

          await runDaemon({ onNotice, projectDir, signal: controller.signal })

          expect(onNotice).not.toHaveBeenNthCalledWith(noticeCount + 1, expect.anything())
        })
      })
    })

    it('says that it is ready when a tick changed nothing', async () => {
      const board = createBoard()
      spyOn(board, 'snapshot').mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)

      await runDaemon({ onNotice, projectDir, signal: controller.signal })

      expect(onNotice).toHaveBeenNthCalledWith(1, {
        level: NoticeLevel.Info,
        message: `Watching the board of ${projectDir}. Press Ctrl-C to stop.`,
      })
    })

    it('says only that it is ready when a tick changed nothing', async () => {
      const board = createBoard()
      spyOn(board, 'snapshot').mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)

      await runDaemon({ onNotice, projectDir, signal: controller.signal })

      expect(onNotice).not.toHaveBeenNthCalledWith(2, expect.anything())
    })

    it('closes the runs an earlier daemon left open before it ticks', async () => {
      const board = createBoard()
      spyOn(board, 'snapshot').mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)
      const store = openStore(projectDir)
      const ticket = createTicket(store, createTestTicket())
      const run = createRun(
        store,
        createTestRun({ definitionHash: findCurrentDefinition(store)?.hash, ticketId: ticket.id })
      )
      claimLease(
        store,
        createTestLease({ expiresAt: Date.now() + msLockTtl, runId: run.id, ticketId: ticket.id })
      )
      closeStore(store)

      await runDaemon({ onNotice, projectDir, signal: controller.signal })

      expect(onNotice).toHaveBeenCalledWith({
        level: NoticeLevel.Warn,
        message: `Run ${run.id} was left open by an earlier daemon. It is closed as stranded.`,
      })
    })

    it('stays quiet when the project is refused', async () => {
      const emptyDir = createTempDir()

      const daemon = runDaemon({
        onNotice,
        projectDir: emptyDir,
        signal: controller.signal,
      })

      await Promise.allSettled([daemon])

      expect(onNotice).not.toHaveBeenCalled()
      await destroyTempDir(emptyDir)
    })

    it('refuses a config that names a board nobody drives', async () => {
      // The config names the test board, which the real registry does not know.
      const daemon = runDaemon({ onNotice, projectDir, signal: controller.signal })

      await expect(daemon).rejects.toThrow(BoardUnavailableError)
    })

    it('refuses a directory that is no project', async () => {
      const emptyDir = createTempDir()

      const daemon = runDaemon({
        onNotice,
        projectDir: emptyDir,
        signal: controller.signal,
      })

      await expect(daemon).rejects.toThrow(InvalidConfigError)
      await destroyTempDir(emptyDir)
    })
  })
})
