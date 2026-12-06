import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { Glob } from 'bun'
import * as Db from '../../../db'
import { closeStore, locateStore, migrateStore, openStore } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import * as SharedUtils from '../../../shared/utils'
import { resolveInstanceDir, writeFileAtomic } from '../../../shared/utils'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { BoardProblem, BoardSourceState } from '../../board'
import { createTestBoard } from '../../board/domain/board.fixtures'
import { HarnessId } from '../../harness'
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
import * as InstanceFileClient from './instance-file-client'
import { listInstanceEntries } from './instance-file-client'
import { loadConfig } from './load-config-use-case'

const { stages } = createTestConfig()
const statuses = stages.map(({ label }) => label)
const board = createTestBoard({ source: { state: BoardSourceState.Found, statuses } })
const chooseBoard = async () => board

const storeFailureCases: [string, string[]][] = [
  ['only a folder where a store companion belongs', ['mkdir -p .kannwas/project.db-wal']],
  [
    'only a dangling link where the store belongs',
    ['mkdir .kannwas', 'ln -s missing/project.db .kannwas/project.db'],
  ],
  [
    'files of the person beside a store folder',
    [
      'mkdir -p .kannwas/project.db-wal .kannwas/agents',
      'echo notes > .kannwas/notes.txt',
      'echo guide > .kannwas/KANNWAS.md',
      'echo agent > .kannwas/agents/dev.md',
    ],
  ],
  [
    'an empty schema folder of the person beside a store folder',
    ['mkdir -p .kannwas/project.db-wal .kannwas/schema'],
  ],
]

const writeFailureCases: [string, string[]][] = [
  ['only a folder where the gitignore belongs', ['mkdir -p .kannwas/.gitignore']],
  [
    'files of the person beside a folder where the gitignore belongs',
    ['mkdir -p .kannwas/.gitignore .kannwas/agents', 'echo notes > .kannwas/notes.txt'],
  ],
]

describe('init-project-use-case', () => {
  describe('initProject', () => {
    let projectDir: FilePath
    let now: number

    const readCurrentDefinition = () => {
      const store = openStore(projectDir)

      try {
        return findCurrentDefinition(store)
      } finally {
        closeStore(store)
      }
    }

    const listInstanceTree = async () => {
      const instanceEntries = await Array.fromAsync(
        new Glob('**/*').scan({ cwd: resolveInstanceDir(projectDir), dot: true, onlyFiles: false })
      )

      return instanceEntries.sort()
    }

    const runSetupCommands = async (setupCommands: string[]) => {
      for (const setupCommand of setupCommands) {
        await Bun.$`sh -c ${setupCommand}`.cwd(projectDir)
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

      const currentDefinition = readCurrentDefinition()

      expect(currentDefinition).toMatchObject({ agentFiles: {} })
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

      const hasConfigFile = await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).exists()

      expect(hasConfigFile).toBe(false)
    })

    it('writes a config that loads, with the stages of the given statuses', async () => {
      await initProject({ chooseBoard, now, projectDir })

      const config = await loadConfig(projectDir)

      const stageLabels = config.stages.map(({ label }) => label)

      expect(stageLabels).toEqual(statuses)
    })

    it('lists the harnesses installed on this machine in the config', async () => {
      spyOn(Bun, 'which').mockReturnValueOnce(null).mockReturnValueOnce('/usr/local/bin/opencode')

      await initProject({ chooseBoard, now, projectDir })

      const { harnesses } = await loadConfig(projectDir)

      expect(harnesses).toEqual([{ id: HarnessId.Opencode }])
    })

    it('lists Claude Code in the config when no harness is installed', async () => {
      spyOn(Bun, 'which').mockReturnValueOnce(null).mockReturnValueOnce(null)

      await initProject({ chooseBoard, now, projectDir })

      const { harnesses } = await loadConfig(projectDir)

      expect(harnesses).toEqual([{ id: HarnessId.ClaudeCode }])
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

      const currentDefinition = readCurrentDefinition()

      expect(currentDefinition).toMatchObject({ adoptedAt: now, firstSeenAt: now })
    })

    it('does nothing in a project that is already initialized', async () => {
      await initProject({ chooseBoard, now, projectDir })

      const secondInitResult = await initProject({ chooseBoard, now, projectDir })

      expect(secondInitResult).toEqual({ state: InitState.AlreadyInitialized })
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
      await migrateStore(store)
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

      const hasStore = await Bun.file(locateStore(projectDir)).exists()

      expect(hasStore).toBe(false)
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

      const hasConfigFile = await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).exists()

      expect(hasConfigFile).toBe(false)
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

      const hasGitignore = await Bun.file(`${resolveInstanceDir(projectDir)}/.gitignore`).exists()

      expect(hasGitignore).toBe(false)
    })

    it('removes the config marker again when a half-initialized project fails', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/.gitignore`, 'kept\n')
      await runSetupCommands(['mkdir -p .kannwas/project.db-wal'])

      await Promise.allSettled([initProject({ chooseBoard, now, projectDir })])

      const hasConfigFile = await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).exists()

      expect(hasConfigFile).toBe(false)
    })

    it('keeps the files that were there before when a half-initialized project fails', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/.gitignore`, 'kept\n')
      await runSetupCommands(['mkdir -p .kannwas/project.db-wal'])

      await Promise.allSettled([initProject({ chooseBoard, now, projectDir })])

      const gitignoreText = await Bun.file(`${resolveInstanceDir(projectDir)}/.gitignore`).text()

      expect(gitignoreText).toBe('kept\n')
    })

    it('keeps a store that existed before when the setup fails', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/.gitignore`, 'kept\n')
      const store = openStore(projectDir)
      await migrateStore(store)
      closeStore(store)
      spyOn(Db, 'openStore').mockImplementationOnce(() => {
        throw new Error('disk full')
      })

      await Promise.allSettled([initProject({ chooseBoard, now, projectDir })])

      const hasStore = await Bun.file(locateStore(projectDir)).exists()

      expect(hasStore).toBe(true)
    })

    it.each(storeFailureCases)(
      'fails with an InitError when the store fails, with %s',
      async (_, setupCommands) => {
        await runSetupCommands(setupCommands)

        const initializeWithBrokenStore = initProject({ chooseBoard, now, projectDir })

        await expect(initializeWithBrokenStore).rejects.toThrow(InitError)
      }
    )

    it.each(storeFailureCases)(
      'leaves the instance directory as it was when the store fails, with %s',
      async (_, setupCommands) => {
        await runSetupCommands(setupCommands)
        const instanceTree = await listInstanceTree()

        await Promise.allSettled([initProject({ chooseBoard, now, projectDir })])

        const remainingInstanceTree = await listInstanceTree()

        expect(remainingInstanceTree).toEqual(instanceTree)
      }
    )

    it.each(writeFailureCases)(
      'fails with an InitError when a file cannot be written, with %s',
      async (_, setupCommands) => {
        await runSetupCommands(setupCommands)

        const initializeWithBlockedFile = initProject({ chooseBoard, now, projectDir })

        await expect(initializeWithBlockedFile).rejects.toThrow(InitError)
      }
    )

    it.each(writeFailureCases)(
      'leaves the instance directory as it was when a file cannot be written, with %s',
      async (_, setupCommands) => {
        await runSetupCommands(setupCommands)
        const instanceTree = await listInstanceTree()

        await Promise.allSettled([initProject({ chooseBoard, now, projectDir })])

        const remainingInstanceTree = await listInstanceTree()

        expect(remainingInstanceTree).toEqual(instanceTree)
      }
    )

    it('takes the instance directory away again when the config of a new project cannot be written', async () => {
      spyOn(SharedUtils, 'writeFileAtomic')
        .mockImplementationOnce(writeFileAtomic)
        .mockImplementationOnce(writeFileAtomic)
        .mockRejectedValueOnce(new Error('disk full'))

      await Promise.allSettled([initProject({ chooseBoard, now, projectDir })])

      const instanceEntries = await listInstanceEntries(projectDir)

      expect(instanceEntries).toBeUndefined()
    })

    it('tells that the undo failed too when the files cannot be removed', async () => {
      await runSetupCommands(['mkdir -p .kannwas/project.db-wal'])
      spyOn(InstanceFileClient, 'removeInstanceEntries').mockRejectedValueOnce(
        new Error('permission denied')
      )

      const initializeAgain = initProject({ chooseBoard, now, projectDir })

      await expect(initializeAgain).rejects.toThrow(
        expect.objectContaining({
          rollbackCause: expect.objectContaining({ message: 'permission denied' }),
        })
      )
    })

    it('names the entries it created, and not the files of the person, when the undo fails', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/.gitignore`, 'kept\n')
      await runSetupCommands(['mkdir -p .kannwas/project.db-wal'])
      spyOn(InstanceFileClient, 'removeInstanceEntries').mockRejectedValueOnce(
        new Error('permission denied')
      )

      const initializeAgain = initProject({ chooseBoard, now, projectDir })

      await expect(initializeAgain).rejects.toThrow(
        expect.objectContaining({
          message: expect.stringContaining(
            `run "kannwas init" again: ${resolveInstanceDir(projectDir)}/config.yaml, ${locateStore(projectDir)}, ${resolveInstanceDir(projectDir)}/schema.`
          ),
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
