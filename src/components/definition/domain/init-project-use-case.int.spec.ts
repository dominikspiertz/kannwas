import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import * as Db from '../../../db'
import { closeStore, locateStore, migrateStore, openStore } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import { resolveInstanceDir } from '../../../shared/utils'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { BoardProblem, BoardSourceState } from '../../board'
import { createTestBoard } from '../../board/domain/board.fixtures'
import { findCurrentDefinition } from '../data-access'
import * as AdoptDefinition from './adopt-definition-use-case'
import { AdoptionState } from './adopt-definition-use-case.types'
import { createTestAgentFile } from './agent.fixtures'
import { createTestConfig } from './config.fixtures'
import { ConfigState } from './config.types'
import { InitError } from './init.errors'
import { initProject } from './init-project-use-case'
import { InitState } from './init-project-use-case.types'
import { ProjectState } from './inspect-project-use-case.types'
import { loadConfig } from './load-config-use-case'

const { stages } = createTestConfig()
const statuses = stages.map(({ label }) => label)
const board = createTestBoard({ source: { state: BoardSourceState.Found, statuses } })
const chooseBoard = async () => board

describe('init-project-use-case', () => {
  describe('initProject', () => {
    let projectDir: FilePath
    let now: number

    const readExistingDefinition = () => {
      const store = openStore(projectDir)

      try {
        return findCurrentDefinition(store)
      } finally {
        closeStore(store)
      }
    }

    beforeEach(() => {
      projectDir = createTempDir()
      now = freezeClock()
    })

    afterEach(async () => {
      restoreClock()
      await destroyTempDir(projectDir)
    })

    it('adopts no agent file when no stage names one', async () => {
      const { fileName, text } = createTestAgentFile()
      await Bun.write(`${resolveInstanceDir(projectDir)}/agents/${fileName}`, text)

      await initProject({ chooseBoard, now, projectDir })

      expect(readExistingDefinition()).toMatchObject({ agentFiles: {} })
    })

    it('initializes an empty directory', async () => {
      const initialization = await initProject({ chooseBoard, now, projectDir })
      expect(initialization).toMatchObject({ state: InitState.Initialized })
    })

    it('refuses a board that is unavailable', async () => {
      const unavailableBoard = createTestBoard({
        source: { hint: 'Run init.', state: BoardSourceState.Missing },
      })

      const initializeWithoutBoard = initProject({
        chooseBoard: async () => unavailableBoard,
        now,
        projectDir,
      })

      await expect(initializeWithoutBoard).rejects.toThrow(
        expect.objectContaining({
          unavailableBoard: expect.objectContaining({ problem: BoardProblem.SourceMissing }),
        })
      )
    })

    it('writes nothing when the board is unavailable', async () => {
      const unavailableBoard = createTestBoard({
        source: { hint: 'Run init.', state: BoardSourceState.Missing },
      })

      await Promise.allSettled([
        initProject({ chooseBoard: async () => unavailableBoard, now, projectDir }),
      ])

      expect(await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).exists()).toBe(false)
    })

    it('writes a config that loads, with the stages of the given statuses', async () => {
      await initProject({ chooseBoard, now, projectDir })

      const config = await loadConfig(projectDir)

      expect(config.stages.map(({ label }) => label)).toEqual(statuses)
    })

    it('writes the instance files, the config last', async () => {
      const initialization = await initProject({ chooseBoard, now, projectDir })

      expect(initialization).toMatchObject({
        written: [
          `${resolveInstanceDir(projectDir)}/schema/kannwas.schema.json`,
          `${resolveInstanceDir(projectDir)}/.gitignore`,
          `${resolveInstanceDir(projectDir)}/config.yaml`,
        ],
      })
    })

    it('keeps the first definition in the store it creates', async () => {
      await initProject({ chooseBoard, now, projectDir })

      const existingDefinition = readExistingDefinition()

      expect(existingDefinition).toMatchObject({ adoptedAt: now, firstSeenAt: now })
    })

    it('does nothing in a project that is already initialized', async () => {
      await initProject({ chooseBoard, now, projectDir })

      const second = await initProject({ chooseBoard, now, projectDir })

      expect(second).toEqual({ state: InitState.AlreadyInitialized })
    })

    it('finishes an interrupted init, keeping the files that are already there', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/.gitignore`, 'kept\n')

      const initialization = await initProject({ chooseBoard, now, projectDir })

      expect(initialization).toMatchObject({
        written: [
          `${resolveInstanceDir(projectDir)}/schema/kannwas.schema.json`,
          `${resolveInstanceDir(projectDir)}/config.yaml`,
        ],
      })
    })

    it('initializes when a store exists but holds no definition yet', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/.gitignore`, 'kept\n')
      const store = openStore(projectDir)
      migrateStore(store)
      closeStore(store)

      const initialization = await initProject({ chooseBoard, now, projectDir })

      expect(initialization).toMatchObject({ state: InitState.Initialized })
    })

    it.each([
      ['an empty config file', '', ConfigState.Empty],
      ['a newer config version', 'version: 99\n', ConfigState.Future],
      ['a config with problems', 'version: 1\n', ConfigState.Invalid],
    ])('refuses %s', async (_, configText, expectedState) => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, configText)

      const initializeRefusedProject = initProject({ chooseBoard, now, projectDir })

      await expect(initializeRefusedProject).rejects.toThrow(
        expect.objectContaining({
          inspectionResult: expect.objectContaining({ state: expectedState }),
        })
      )
    })

    it('creates no store for a refused config', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, '')

      await Promise.allSettled([initProject({ chooseBoard, now, projectDir })])

      expect(await Bun.file(locateStore(projectDir)).exists()).toBe(false)
    })

    it('refuses a damaged project, whose config is gone but whose store has a definition', async () => {
      await initProject({ chooseBoard, now, projectDir })
      await Bun.$`rm ${resolveInstanceDir(projectDir)}/config.yaml`

      const initializeDamagedProject = initProject({ chooseBoard, now, projectDir })

      await expect(initializeDamagedProject).rejects.toThrow(
        expect.objectContaining({
          inspectionResult: expect.objectContaining({ state: ProjectState.Damaged }),
        })
      )
    })

    it('writes no config for a damaged project', async () => {
      await initProject({ chooseBoard, now, projectDir })
      await Bun.$`rm ${resolveInstanceDir(projectDir)}/config.yaml`

      await Promise.allSettled([initProject({ chooseBoard, now, projectDir })])

      expect(await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).exists()).toBe(false)
    })

    it('refuses a project whose existing store cannot be read', async () => {
      await Bun.write(locateStore(projectDir), 'not a database')

      const initializeWithBrokenStore = initProject({ chooseBoard, now, projectDir })

      await expect(initializeWithBrokenStore).rejects.toThrow(
        expect.objectContaining({
          inspectionResult: expect.objectContaining({ state: ProjectState.StoreUnreadable }),
        })
      )
    })

    it('tells what failed when the store cannot be set up', async () => {
      spyOn(Db, 'openStore').mockImplementationOnce(() => {
        throw new Error('disk full')
      })

      const initializeAgain = initProject({ chooseBoard, now, projectDir })

      await expect(initializeAgain).rejects.toThrow(InitError)
    })

    it('fails and takes its files away when the store refuses the config it was given', async () => {
      spyOn(AdoptDefinition, 'adoptConfig').mockReturnValueOnce({
        state: AdoptionState.ConfigRefused,
        unusableConfig: { state: ConfigState.Empty },
      })

      const initializeWithRefusal = initProject({ chooseBoard, now, projectDir })

      await expect(initializeWithRefusal).rejects.toThrow(InitError)
    })

    it('takes the whole instance directory away again when a new project fails', async () => {
      spyOn(Db, 'openStore').mockImplementationOnce(() => {
        throw new Error('disk full')
      })

      await Promise.allSettled([initProject({ chooseBoard, now, projectDir })])

      expect(await Bun.file(`${resolveInstanceDir(projectDir)}/.gitignore`).exists()).toBe(false)
    })

    it('removes the config marker again when a half-initialized project fails', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/.gitignore`, 'kept\n')
      spyOn(Db, 'openStore').mockImplementationOnce(() => {
        throw new Error('disk full')
      })

      await Promise.allSettled([initProject({ chooseBoard, now, projectDir })])

      expect(await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).exists()).toBe(false)
    })

    it('keeps the files that were there before when a half-initialized project fails', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/.gitignore`, 'kept\n')
      spyOn(Db, 'openStore').mockImplementationOnce(() => {
        throw new Error('disk full')
      })

      await Promise.allSettled([initProject({ chooseBoard, now, projectDir })])

      expect(await Bun.file(`${resolveInstanceDir(projectDir)}/.gitignore`).text()).toBe('kept\n')
    })

    it('keeps a store that existed before when the setup fails', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/.gitignore`, 'kept\n')
      const store = openStore(projectDir)
      migrateStore(store)
      closeStore(store)
      spyOn(Db, 'openStore').mockImplementationOnce(() => {
        throw new Error('disk full')
      })

      await Promise.allSettled([initProject({ chooseBoard, now, projectDir })])

      expect(await Bun.file(locateStore(projectDir)).exists()).toBe(true)
    })

    it('tells that the undo failed too when the files cannot be removed', async () => {
      spyOn(Db, 'openStore').mockImplementationOnce(() => {
        throw new Error('disk full')
      })
      spyOn(Db, 'removeStore').mockRejectedValueOnce(new Error('permission denied'))

      const initializeAgain = initProject({ chooseBoard, now, projectDir })

      await expect(initializeAgain).rejects.toThrow(
        expect.objectContaining({
          rollbackCause: expect.objectContaining({ message: 'permission denied' }),
        })
      )
    })

    it('asks nothing of a project it refuses', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, '')
      const askForBoard = mock(chooseBoard)

      await Promise.allSettled([initProject({ chooseBoard: askForBoard, now, projectDir })])

      expect(askForBoard).not.toHaveBeenCalled()
    })

    it('asks nothing of an initialized project', async () => {
      await initProject({ chooseBoard, now, projectDir })
      const askForBoard = mock(chooseBoard)

      await initProject({ chooseBoard: askForBoard, now, projectDir })

      expect(askForBoard).not.toHaveBeenCalled()
    })

    it('writes nothing when no board is chosen', async () => {
      const initialization = await initProject({
        chooseBoard: async () => undefined,
        now,
        projectDir,
      })

      expect(initialization).toEqual({ state: InitState.Cancelled })
    })

    it('refuses a project that has both config.yaml and config.yml', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, 'a: 1\n')
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yml`, 'a: 1\n')

      const initializeAmbiguousProject = initProject({ chooseBoard, now, projectDir })

      await expect(initializeAmbiguousProject).rejects.toThrow(
        expect.objectContaining({
          inspectionResult: expect.objectContaining({ state: ConfigState.Ambiguous }),
        })
      )
    })
  })
})
