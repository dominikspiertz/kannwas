import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { closeStore, locateStore, migrateStore, openStore } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import { resolveInstanceDir } from '../../../shared/utils'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { adoptConfig } from './adopt-definition-use-case'
import { createTestConfig } from './config.fixtures'
import { ConfigState } from './config.types'
import { renderConfigFile } from './config-file-service'
import { inspectProject } from './inspect-project-use-case'
import { ProjectState } from './inspect-project-use-case.types'

const { board, stages } = createTestConfig()
const configText = renderConfigFile({ board, stages })

describe('inspect-project-use-case', () => {
  describe('inspectProject', () => {
    let projectDir: FilePath
    let now: number

    const adoptExistingConfig = () => {
      const store = openStore(projectDir)

      migrateStore(store)
      adoptConfig(store, { agentFiles: {}, configText, now })
      closeStore(store)
    }

    beforeEach(() => {
      projectDir = createTempDir()
      now = freezeClock()
    })

    afterEach(async () => {
      restoreClock()
      await destroyTempDir(projectDir)
    })

    it('finds a directory with nothing in it uninitialized', async () => {
      const inspectionResult = await inspectProject(projectDir)
      expect(inspectionResult).toEqual({ state: ProjectState.Uninitialized })
    })

    it('finds instance files without a config half initialized', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/.gitignore`, 'kept\n')

      const inspectionResult = await inspectProject(projectDir)

      expect(inspectionResult).toEqual({ state: ProjectState.HalfInitialized })
    })

    it('finds a store without a definition half initialized', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/.gitignore`, 'kept\n')
      const store = openStore(projectDir)
      migrateStore(store)
      closeStore(store)

      const inspectionResult = await inspectProject(projectDir)

      expect(inspectionResult).toEqual({ state: ProjectState.HalfInitialized })
    })

    it('finds a missing config with an adopted definition in the store damaged', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/.gitignore`, 'kept\n')
      adoptExistingConfig()

      const inspectionResult = await inspectProject(projectDir)

      expect(inspectionResult).toMatchObject({
        existingDefinition: { adoptedAt: now, configFile: configText },
        state: ProjectState.Damaged,
      })
    })

    it('reports a store that cannot be read, with its location', async () => {
      await Bun.write(locateStore(projectDir), 'not a database')

      const inspectionResult = await inspectProject(projectDir)

      expect(inspectionResult).toMatchObject({
        state: ProjectState.StoreUnreadable,
        storeLocation: locateStore(projectDir),
      })
    })

    it('passes the state of an existing config through, without reading the store', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, configText)
      await Bun.write(locateStore(projectDir), 'not a database')

      const inspectionResult = await inspectProject(projectDir)

      expect(inspectionResult).toMatchObject({ state: ConfigState.Loaded })
    })

    it.each([
      ['an empty config', '', ConfigState.Empty],
      ['a newer config version', 'version: 99\n', ConfigState.Future],
    ])('passes %s through', async (_, text, expectedState) => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, text)

      const inspectionResult = await inspectProject(projectDir)

      expect(inspectionResult).toMatchObject({ state: expectedState })
    })
  })
})
