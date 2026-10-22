import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import * as clack from '@clack/prompts'
import * as db from '../../../../db'
import { locateStore } from '../../../../db'
import type { FilePath } from '../../../../shared/utils'
import { resolveInstanceDir } from '../../../../shared/utils'
import { freezeClock, restoreClock } from '../../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../../shared/utils/testing/dir'
import { createTestConfig } from '../../domain/config.fixtures'
import { InitStoreError } from '../../domain/init.errors'
import { runInitCommand } from './init-command'
import { InitExitCode } from './init-command.types'

const { board, stages } = createTestConfig()
const statuses = stages.map(({ label }) => label)

describe('init-command', () => {
  describe('runInitCommand', () => {
    let projectDir: FilePath
    let now: number

    beforeEach(() => {
      projectDir = createTempDir()
      now = freezeClock()
      spyOn(clack, 'confirm').mockResolvedValue(true)
      spyOn(clack.log, 'error').mockReturnValue()
      spyOn(clack.log, 'info').mockReturnValue()
      spyOn(clack.log, 'success').mockReturnValue()
      spyOn(clack, 'outro').mockReturnValue()
    })

    afterEach(async () => {
      restoreClock()
      await destroyTempDir(projectDir)
    })

    it('asks for the directory it is about to use', async () => {
      await runInitCommand({ board, now, projectDir, statuses })

      expect(clack.confirm).toHaveBeenCalledWith({
        message: `Create a Kannwas project in ${projectDir}?`,
      })
    })

    it('initializes the project after a yes and succeeds', async () => {
      const exitCode = await runInitCommand({ board, now, projectDir, statuses })
      expect(exitCode).toBe(InitExitCode.Success)
    })

    it('writes the config after a yes', async () => {
      await runInitCommand({ board, now, projectDir, statuses })
      expect(await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).exists()).toBe(true)
    })

    it('tells where it initialized', async () => {
      await runInitCommand({ board, now, projectDir, statuses })
      expect(clack.log.success).toHaveBeenCalledWith(`Initialized Kannwas in ${projectDir}.`)
    })

    it('succeeds without changing anything after a no', async () => {
      spyOn(clack, 'confirm').mockResolvedValueOnce(false)

      const exitCode = await runInitCommand({ board, now, projectDir, statuses })

      expect(exitCode).toBe(InitExitCode.Success)
    })

    it('writes nothing after a cancel', async () => {
      spyOn(clack, 'isCancel').mockReturnValueOnce(true)

      await runInitCommand({ board, now, projectDir, statuses })

      expect(await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).exists()).toBe(false)
    })

    it('writes nothing after a no', async () => {
      spyOn(clack, 'confirm').mockResolvedValueOnce(false)

      await runInitCommand({ board, now, projectDir, statuses })

      expect(await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).exists()).toBe(false)
    })

    it('leaves an initialized project alone and succeeds', async () => {
      await runInitCommand({ board, now, projectDir, statuses })

      const exitCode = await runInitCommand({ board, now, projectDir, statuses })

      expect(exitCode).toBe(InitExitCode.Success)
    })

    it('says that the project is already initialized', async () => {
      await runInitCommand({ board, now, projectDir, statuses })

      await runInitCommand({ board, now, projectDir, statuses })

      expect(clack.log.info).toHaveBeenCalledWith(
        'This project is already initialized. Nothing was changed.'
      )
    })

    it('fails for a config it must not overwrite', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, '')

      const exitCode = await runInitCommand({ board, now, projectDir, statuses })

      expect(exitCode).toBe(InitExitCode.Failure)
    })

    it.each([
      ['an empty config', '', 'The config file is empty.'],
      ['a newer config version', 'version: 99\n', 'format version 99'],
    ])('names %s as the reason', async (_, configText, expectedText) => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, configText)

      await runInitCommand({ board, now, projectDir, statuses })

      expect(clack.log.error).toHaveBeenCalledWith(expect.stringContaining(expectedText))
    })

    it('tells how to recover a damaged project', async () => {
      await runInitCommand({ board, now, projectDir, statuses })
      await Bun.$`rm ${resolveInstanceDir(projectDir)}/config.yaml`

      await runInitCommand({ board, now, projectDir, statuses })

      expect(clack.log.error).toHaveBeenCalledWith(
        expect.stringContaining('Restore config.yaml from version control')
      )
    })

    it('tells where an unreadable store is', async () => {
      await Bun.write(locateStore(projectDir), 'not a database')

      await runInitCommand({ board, now, projectDir, statuses })

      expect(clack.log.error).toHaveBeenCalledWith(
        expect.stringContaining(`cannot read its existing store (${locateStore(projectDir)})`)
      )
    })

    it('lets the error of a store that cannot be set up reach the error handler', async () => {
      spyOn(db, 'openStore').mockImplementationOnce(() => {
        throw new Error('disk full')
      })

      const initializeWithFullDisk = runInitCommand({ board, now, projectDir, statuses })

      await expect(initializeWithFullDisk).rejects.toThrow(InitStoreError)
    })

    it('names the reason when the store cannot be set up', async () => {
      spyOn(db, 'openStore').mockImplementationOnce(() => {
        throw new Error('disk full')
      })

      const initializeWithFullDisk = runInitCommand({ board, now, projectDir, statuses })

      await expect(initializeWithFullDisk).rejects.toThrow(
        expect.objectContaining({ message: expect.stringContaining('disk full') })
      )
    })

    it('does not hide an error it does not know', async () => {
      spyOn(db, 'storeExists').mockRejectedValueOnce(new Error('unexpected'))

      const runAgain = runInitCommand({ board, now, projectDir, statuses })

      await expect(runAgain).rejects.toThrow('unexpected')
    })
  })
})
