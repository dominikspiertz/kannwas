import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import * as ClackPrompts from '@clack/prompts'
import * as Db from '../../../../db'
import { locateStore } from '../../../../db'
import type { FilePath } from '../../../../shared/utils'
import { resolveInstanceDir } from '../../../../shared/utils'
import { freezeClock, restoreClock } from '../../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../../shared/utils/testing/dir'
import * as Board from '../../../board'
import { BoardSourceState, BoardUnavailableError } from '../../../board'
import { createTestBoard } from '../../../board/domain/board.fixtures'
import { createTestConfig } from '../../domain/config.fixtures'
import { InitStoreError } from '../../domain/init.errors'
import { loadConfig } from '../../domain/load-config-use-case'
import { runInitCommand } from './init-command'
import { InitExitCode } from './init-command.types'

const { stages } = createTestConfig()
const statuses = stages.map(({ label }) => label)
const board = createTestBoard({ source: { state: BoardSourceState.Found, statuses } })

describe('init-command', () => {
  describe('runInitCommand', () => {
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
      await runInitCommand({ now, projectDir })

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

      await runInitCommand({ now, projectDir })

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

      await Promise.allSettled([runInitCommand({ now, projectDir })])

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

      await runInitCommand({ now, projectDir })

      const config = await loadConfig(projectDir)
      expect(config.board.adapter).toBe('other')
    })

    it('writes nothing after the board choice is cancelled', async () => {
      spyOn(ClackPrompts, 'isCancel').mockReturnValueOnce(true)

      await runInitCommand({ now, projectDir })

      expect(await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).exists()).toBe(false)
    })

    it('asks for the directory it is about to use', async () => {
      await runInitCommand({ now, projectDir })

      expect(ClackPrompts.confirm).toHaveBeenCalledWith({
        message: `Create a Kannwas project in ${projectDir} on ${board.name}?`,
      })
    })

    it('initializes the project after a yes and succeeds', async () => {
      const exitCode = await runInitCommand({ now, projectDir })
      expect(exitCode).toBe(InitExitCode.Success)
    })

    it('writes the config after a yes', async () => {
      await runInitCommand({ now, projectDir })
      expect(await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).exists()).toBe(true)
    })

    it('tells where it initialized', async () => {
      await runInitCommand({ now, projectDir })
      expect(ClackPrompts.log.success).toHaveBeenCalledWith(`Initialized Kannwas in ${projectDir}.`)
    })

    it('succeeds without changing anything after a no', async () => {
      spyOn(ClackPrompts, 'confirm').mockResolvedValueOnce(false)

      const exitCode = await runInitCommand({ now, projectDir })

      expect(exitCode).toBe(InitExitCode.Success)
    })

    it('writes nothing after a cancel', async () => {
      spyOn(ClackPrompts, 'isCancel').mockReturnValueOnce(false).mockReturnValueOnce(true)

      await runInitCommand({ now, projectDir })

      expect(await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).exists()).toBe(false)
    })

    it('writes nothing after a no', async () => {
      spyOn(ClackPrompts, 'confirm').mockResolvedValueOnce(false)

      await runInitCommand({ now, projectDir })

      expect(await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).exists()).toBe(false)
    })

    it('leaves an initialized project alone and succeeds', async () => {
      await runInitCommand({ now, projectDir })

      const exitCode = await runInitCommand({ now, projectDir })

      expect(exitCode).toBe(InitExitCode.Success)
    })

    it('says that the project is already initialized', async () => {
      await runInitCommand({ now, projectDir })

      await runInitCommand({ now, projectDir })

      expect(ClackPrompts.log.info).toHaveBeenCalledWith(
        'This project is already initialized. Nothing was changed.'
      )
    })

    it('fails for a config it must not overwrite', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, '')

      const exitCode = await runInitCommand({ now, projectDir })

      expect(exitCode).toBe(InitExitCode.Failure)
    })

    it.each([
      ['an empty config', '', 'The config file is empty.'],
      ['a newer config version', 'version: 99\n', 'format version 99'],
    ])('names %s as the reason', async (_, configText, expectedText) => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, configText)

      await runInitCommand({ now, projectDir })

      expect(ClackPrompts.log.error).toHaveBeenCalledWith(expect.stringContaining(expectedText))
    })

    it('tells how to recover a damaged project', async () => {
      await runInitCommand({ now, projectDir })
      await Bun.$`rm ${resolveInstanceDir(projectDir)}/config.yaml`

      await runInitCommand({ now, projectDir })

      expect(ClackPrompts.log.error).toHaveBeenCalledWith(
        expect.stringContaining('Restore config.yaml from version control')
      )
    })

    it('tells where an unreadable store is', async () => {
      await Bun.write(locateStore(projectDir), 'not a database')

      await runInitCommand({ now, projectDir })

      expect(ClackPrompts.log.error).toHaveBeenCalledWith(
        expect.stringContaining(`cannot read its existing store (${locateStore(projectDir)})`)
      )
    })

    it('lets the error of a store that cannot be set up reach the error handler', async () => {
      spyOn(Db, 'openStore').mockImplementationOnce(() => {
        throw new Error('disk full')
      })

      const initializeWithFullDisk = runInitCommand({ now, projectDir })

      await expect(initializeWithFullDisk).rejects.toThrow(InitStoreError)
    })

    it('names the reason when the store cannot be set up', async () => {
      spyOn(Db, 'openStore').mockImplementationOnce(() => {
        throw new Error('disk full')
      })

      const initializeWithFullDisk = runInitCommand({ now, projectDir })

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

      const initializeWithoutBoard = runInitCommand({ now, projectDir })

      await expect(initializeWithoutBoard).rejects.toThrow(BoardUnavailableError)
    })

    it('does not hide an error it does not know', async () => {
      spyOn(Db, 'storeExists').mockRejectedValueOnce(new Error('unexpected'))

      const runAgain = runInitCommand({ now, projectDir })

      await expect(runAgain).rejects.toThrow('unexpected')
    })
  })
})
