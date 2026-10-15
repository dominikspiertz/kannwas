import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { openDb } from '../../db/sqlite'
import type { FilePath } from '../../shared/utils'
import { resolveDbPath, resolveInstanceDir } from '../../shared/utils'
import { freezeClock, restoreClock } from '../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../shared/utils/testing/dir'
import { findCurrentDefinition } from '../data-access'
import { AdoptionState } from './adopt-definition-use-case.types'
import { createTestConfig } from './config.fixtures'
import { ConfigState } from './config.types'
import { InitStoreError } from './init.errors'
import { initProject } from './init-project-use-case'
import { InitState } from './init-project-use-case.types'
import { loadConfig } from './load-config-use-case'

const { board, stages } = createTestConfig()
const statuses = stages.map(({ label }) => label)

describe('init-project-use-case', () => {
  describe('initProject', () => {
    let projectDir: FilePath
    let now: number

    beforeEach(() => {
      projectDir = createTempDir()
      now = freezeClock()
    })

    afterEach(async () => {
      restoreClock()
      await destroyTempDir(projectDir)
    })

    it('initializes an empty directory, and the config it writes loads', async () => {
      const initialization = await initProject({ board, now, projectDir, statuses })
      const config = await loadConfig(projectDir)

      expect(initialization).toMatchObject({ state: InitState.Initialized })
      expect(config.stages.map(({ label }) => label)).toEqual(statuses)
    })

    it('writes the instance files, the config last', async () => {
      const initialization = await initProject({ board, now, projectDir, statuses })

      expect(initialization).toMatchObject({
        written: [
          `${resolveInstanceDir(projectDir)}/schema/kannwas.schema.json`,
          `${resolveInstanceDir(projectDir)}/.gitignore`,
          `${resolveInstanceDir(projectDir)}/config.yaml`,
        ],
      })
    })

    it('adopts the first definition into the store it creates', async () => {
      const initialization = await initProject({ board, now, projectDir, statuses })
      const db = openDb(resolveDbPath(projectDir))
      const currentDefinition = findCurrentDefinition(db)
      db.$client.close()

      expect(initialization).toMatchObject({ adoption: { state: AdoptionState.Adopted } })
      expect(currentDefinition).toMatchObject({ adoptedAt: now, firstSeenAt: now })
    })

    it('does nothing in a project that is already initialized', async () => {
      await initProject({ board, now, projectDir, statuses })

      const second = await initProject({ board, now, projectDir, statuses })

      expect(second).toEqual({ state: InitState.AlreadyInitialized })
    })

    it('finishes an interrupted init, keeping the files that are already there', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/.gitignore`, 'kept\n')

      const initialization = await initProject({ board, now, projectDir, statuses })

      expect(initialization).toMatchObject({
        state: InitState.Initialized,
        written: [
          `${resolveInstanceDir(projectDir)}/schema/kannwas.schema.json`,
          `${resolveInstanceDir(projectDir)}/config.yaml`,
        ],
      })
    })

    it.each([
      ['an empty config file', '', ConfigState.Empty],
      ['a newer config version', 'version: 99\n', ConfigState.Future],
      ['a config with problems', 'version: 1\n', ConfigState.Invalid],
    ])('refuses %s and writes nothing else', async (_, configText, expectedState) => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, configText)

      const initialization = await initProject({ board, now, projectDir, statuses })

      expect(initialization).toMatchObject({
        inspectionResult: { state: expectedState },
        state: InitState.Refused,
      })
      expect(await Bun.file(resolveDbPath(projectDir)).exists()).toBe(false)
    })

    it('tells what failed when the store cannot be set up, after the files were written', async () => {
      await Bun.write(`${resolveDbPath(projectDir)}/keep`, '')

      const initializeAgain = initProject({ board, now, projectDir, statuses })

      await expect(initializeAgain).rejects.toThrow(InitStoreError)
      expect(await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).exists()).toBe(true)
    })

    it('refuses a project that has both config.yaml and config.yml', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, 'a: 1\n')
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yml`, 'a: 1\n')

      const initialization = await initProject({ board, now, projectDir, statuses })

      expect(initialization).toMatchObject({
        inspectionResult: { state: ConfigState.Ambiguous },
        state: InitState.Refused,
      })
    })
  })
})
