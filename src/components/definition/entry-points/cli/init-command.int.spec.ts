import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import * as ClackPrompts from '@clack/prompts'
import * as Db from '../../../../db'
import { locateStore } from '../../../../db'
import type { FilePath } from '../../../../shared/utils'
import { resolveAgentsDir, resolveInstanceDir } from '../../../../shared/utils'
import { freezeClock, restoreClock } from '../../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../../shared/utils/testing/dir'
import { foreignValue } from '../../../../shared/utils/testing/foreign-value'
import * as Board from '../../../board'
import { BoardSourceState, BoardUnavailableError } from '../../../board'
import { createTestBoard } from '../../../board/domain/board.fixtures'
import { createTestConfig } from '../../domain/config.fixtures'
import { InitError } from '../../domain/init.errors'
import { loadConfig } from '../../domain/load-config-use-case'
import { initCommand } from './init-command'

const { stages } = createTestConfig()
const statuses = stages.map(({ label }) => label)
const board = createTestBoard({ source: { state: BoardSourceState.Found, statuses } })

describe('init-command', () => {
  describe('initCommand', () => {
    let projectDir: FilePath
    let now: number

    beforeEach(() => {
      projectDir = createTempDir()
      now = freezeClock()
      spyOn(Board, 'listBoards').mockReturnValue([board])
      spyOn(ClackPrompts, 'select').mockResolvedValue(board)
      spyOn(ClackPrompts, 'confirm').mockResolvedValue(true)
      spyOn(ClackPrompts.log, 'error').mockReturnValue()
      spyOn(ClackPrompts.log, 'info').mockReturnValue()
      spyOn(ClackPrompts.log, 'success').mockReturnValue()
      spyOn(ClackPrompts, 'outro').mockReturnValue()
    })

    afterEach(async () => {
      restoreClock()
      await destroyTempDir(projectDir)
    })

    it('asks which board the project uses', async () => {
      await initCommand({ now, projectDir })

      expect(ClackPrompts.select).toHaveBeenCalledWith({
        message: 'Which board does this project use?',
        options: [{ hint: 'found in this directory', label: board.name, value: board }],
      })
    })

    it('offers every board and says which has its data here', async () => {
      const emptyBoard = createTestBoard({
        name: 'empty',
        source: { hint: 'Run init.', state: BoardSourceState.Missing },
      })

      spyOn(Board, 'listBoards').mockReturnValueOnce([emptyBoard, board])

      await initCommand({ now, projectDir })

      expect(ClackPrompts.select).toHaveBeenCalledWith(
        expect.objectContaining({
          options: [
            { hint: 'not found in this directory yet', label: 'empty', value: emptyBoard },
            { hint: 'found in this directory', label: board.name, value: board },
          ],
        })
      )
    })

    it('says when the config of a board cannot be read', async () => {
      const brokenBoard = createTestBoard({
        source: { message: 'bad yaml', state: BoardSourceState.Invalid },
      })

      spyOn(Board, 'listBoards').mockReturnValueOnce([brokenBoard])

      await Promise.allSettled([initCommand({ now, projectDir })])

      expect(ClackPrompts.select).toHaveBeenCalledWith(
        expect.objectContaining({
          options: [expect.objectContaining({ hint: 'found, but its config cannot be read' })],
        })
      )
    })

    it('initializes with the board that was chosen', async () => {
      const otherBoard = createTestBoard({
        name: 'other',
        source: { state: BoardSourceState.Found, statuses: ['Ready', 'Done'] },
      })
      spyOn(ClackPrompts, 'select').mockResolvedValueOnce(otherBoard)

      spyOn(Board, 'listBoards').mockReturnValueOnce([board, otherBoard])

      await initCommand({ now, projectDir })

      const config = await loadConfig(projectDir)

      expect(config.board.adapter).toBe('other')
    })

    it('hands back a value outside the known set unchanged', async () => {
      const foreignInput = { state: foreignValue } as never
      spyOn(Board, 'listBoards').mockReturnValueOnce([createTestBoard({ source: foreignInput })])
      spyOn(ClackPrompts, 'select').mockResolvedValueOnce(ClackPrompts.CANCEL_SYMBOL)

      await initCommand({ now, projectDir })

      expect(ClackPrompts.select).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ options: [expect.objectContaining({ hint: foreignInput })] })
      )
    })

    it('writes nothing after the board choice is cancelled', async () => {
      spyOn(ClackPrompts, 'select').mockResolvedValueOnce(ClackPrompts.CANCEL_SYMBOL)

      await initCommand({ now, projectDir })

      const hasConfigFile = await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).exists()

      expect(hasConfigFile).toBe(false)
    })

    it('asks for the directory it is about to use', async () => {
      await initCommand({ now, projectDir })

      expect(ClackPrompts.confirm).toHaveBeenCalledWith({
        message: `Create a Kannwas project in ${projectDir} on ${board.name}?`,
      })
    })

    it('writes the config after a yes', async () => {
      await initCommand({ now, projectDir })

      const hasConfigFile = await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).exists()

      expect(hasConfigFile).toBe(true)
    })

    it('tells where it initialized', async () => {
      await initCommand({ now, projectDir })
      expect(ClackPrompts.log.success).toHaveBeenCalledWith(`Initialized Kannwas in ${projectDir}.`)
    })

    it('writes nothing after a cancel', async () => {
      spyOn(ClackPrompts, 'confirm').mockResolvedValueOnce(ClackPrompts.CANCEL_SYMBOL)

      await initCommand({ now, projectDir })

      const hasConfigFile = await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).exists()

      expect(hasConfigFile).toBe(false)
    })

    it('writes nothing after a no', async () => {
      spyOn(ClackPrompts, 'confirm').mockResolvedValueOnce(false)

      await initCommand({ now, projectDir })

      const hasConfigFile = await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).exists()

      expect(hasConfigFile).toBe(false)
    })

    it('says that the project is already initialized', async () => {
      await initCommand({ now, projectDir })

      await initCommand({ now, projectDir })

      expect(ClackPrompts.log.info).toHaveBeenCalledWith(
        'This project is already initialized. Nothing was changed.'
      )
    })

    it('lets the refusal of a project it must not overwrite reach the error handler', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, '')

      const initializeRefusedProject = initCommand({ now, projectDir })

      await expect(initializeRefusedProject).rejects.toThrow(InitError)
    })

    it('asks nothing of a project it refuses', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, '')

      await Promise.allSettled([initCommand({ now, projectDir })])

      expect(ClackPrompts.select).not.toHaveBeenCalled()
    })

    it('asks nothing of an initialized project', async () => {
      await initCommand({ now, projectDir })
      spyOn(ClackPrompts, 'select').mockClear()

      await initCommand({ now, projectDir })

      expect(ClackPrompts.select).not.toHaveBeenCalled()
    })

    it('stops before it writes when the agents folder is blocked', async () => {
      await Bun.write(resolveAgentsDir(projectDir), '')

      await Promise.allSettled([initCommand({ now, projectDir })])

      const hasConfigFile = await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).exists()

      expect(hasConfigFile).toBe(false)
    })

    it('lets the error of a store that cannot be set up reach the error handler', async () => {
      await Bun.$`mkdir -p ${locateStore(projectDir)}-wal`

      const initializeWithFullDisk = initCommand({ now, projectDir })

      await expect(initializeWithFullDisk).rejects.toThrow(InitError)
    })

    it('names the reason when the store cannot be set up', async () => {
      spyOn(Db, 'openStore').mockImplementationOnce(() => {
        throw new Error('disk full')
      })

      const initializeWithFullDisk = initCommand({ now, projectDir })

      await expect(initializeWithFullDisk).rejects.toThrow(
        expect.objectContaining({ message: expect.stringContaining('disk full') })
      )
    })

    it('lets the error of an unavailable board reach the error handler', async () => {
      const unavailableBoard = createTestBoard({
        source: { hint: 'Run "backlog init" first.', state: BoardSourceState.Missing },
      })

      spyOn(Board, 'listBoards').mockReturnValueOnce([unavailableBoard])
      spyOn(ClackPrompts, 'select').mockResolvedValueOnce(unavailableBoard)

      const initializeWithoutBoard = initCommand({ now, projectDir })

      await expect(initializeWithoutBoard).rejects.toThrow(BoardUnavailableError)
    })

    it('does not hide an error it does not know', async () => {
      spyOn(Db, 'storeExists').mockRejectedValueOnce(new Error('unexpected'))

      const runAgain = initCommand({ now, projectDir })

      await expect(runAgain).rejects.toThrow('unexpected')
    })
  })
})
