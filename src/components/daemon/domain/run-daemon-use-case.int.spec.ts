import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { closeStore, openStore } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import type { BoardTicket } from '../../board'
import * as Board from '../../board'
import { BoardSourceState, BoardUnavailableError } from '../../board'
import { createTestBoard, createTestBoardTicket } from '../../board/domain/board.fixtures'
import { InvalidConfigError } from '../../definition'
import { createTestConfig } from '../../definition/domain/config.fixtures'
import { initProject } from '../../definition/domain/init-project-use-case'
import { findTicketByExternalId } from '../../ticket'
import { runDaemon } from './run-daemon-use-case'

describe('run-daemon-use-case', () => {
  const { stages } = createTestConfig()
  const statuses = stages.map(({ label }) => label)
  const [firstStatus] = statuses
  const tickCount = 3

  let projectDir: FilePath
  let controller: AbortController
  let onReady: () => void

  const stopAfterThisTick = (tickets: BoardTicket[] = []) => {
    controller.abort()

    return Promise.resolve(tickets)
  }

  const createBoard = () => createTestBoard({ source: { state: BoardSourceState.Found, statuses } })

  const useBoard = (board: ReturnType<typeof createBoard> | undefined) =>
    // biome-ignore lint/security/noSecrets: the name of the function under test is not a secret
    spyOn(Board, 'findBoardByName').mockReturnValueOnce(board)

  beforeEach(async () => {
    const now = freezeClock()
    projectDir = createTempDir()
    controller = new AbortController()
    onReady = mock()
    spyOn(Bun, 'sleep').mockResolvedValue()
    await initProject({ board: createBoard(), now, projectDir })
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

      await runDaemon({ onReady, projectDir, signal: controller.signal })

      const store = openStore(projectDir)
      const ticket = findTicketByExternalId(store, boardTicket.id)
      closeStore(store)
      expect(ticket).toBeDefined()
    })

    it('ticks until the signal aborts', async () => {
      const board = createBoard()
      const snapshot = spyOn(board, 'snapshot')
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)

      await runDaemon({ onReady, projectDir, signal: controller.signal })

      expect(snapshot.mock.calls).toEqual(Array.from({ length: tickCount }, () => [projectDir]))
    })

    it('says it is ready before the first tick', async () => {
      const board = createBoard()
      spyOn(board, 'snapshot').mockImplementationOnce(() => stopAfterThisTick())
      useBoard(board)

      await runDaemon({ onReady, projectDir, signal: controller.signal })

      expect(onReady).toHaveBeenCalledTimes(1)
    })

    it('stays quiet when the project is refused', async () => {
      const emptyDir = createTempDir()

      const daemon = runDaemon({ onReady, projectDir: emptyDir, signal: controller.signal })

      await Promise.allSettled([daemon])
      expect(onReady).not.toHaveBeenCalled()
      await destroyTempDir(emptyDir)
    })

    it('refuses a config that names a board nobody drives', async () => {
      useBoard(undefined)

      const daemon = runDaemon({ onReady, projectDir, signal: controller.signal })

      await expect(daemon).rejects.toThrow(BoardUnavailableError)
    })

    it('refuses a directory that is no project', async () => {
      const emptyDir = createTempDir()

      const daemon = runDaemon({ onReady, projectDir: emptyDir, signal: controller.signal })

      await expect(daemon).rejects.toThrow(InvalidConfigError)
      await destroyTempDir(emptyDir)
    })
  })
})
