import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { closeStore, locateStore, migrateStore, openStore } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import { resolveAgentsDir, resolveInstanceDir } from '../../../shared/utils'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { adoptConfig } from './adopt-definition-use-case'
import { testProjectPrompt, testSystemPrompt } from './agent.fixtures'
import { createTestConfig } from './config.fixtures'
import { ConfigState } from './config.types'
import { renderConfigFile } from './config-file-service'
import { inspectProject } from './inspect-project-use-case'
import { ProjectState } from './inspect-project-use-case.types'

const { board, harnesses, stages } = createTestConfig()
const configText = renderConfigFile({ board, harnesses, stages })

describe('inspect-project-use-case', () => {
  describe('inspectProject', () => {
    let projectDir: FilePath
    let now: number

    const adoptExistingConfig = async () => {
      const store = openStore(projectDir)

      await migrateStore(store)
      adoptConfig(store, {
        agentFiles: [],
        configText,
        now,
        projectPrompt: testProjectPrompt,
        systemPrompt: testSystemPrompt,
      })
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
      await migrateStore(store)
      closeStore(store)

      const inspectionResult = await inspectProject(projectDir)

      expect(inspectionResult).toEqual({ state: ProjectState.HalfInitialized })
    })

    it('finds a missing config with an adopted definition in the store damaged', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/.gitignore`, 'kept\n')
      await adoptExistingConfig()

      const inspectionResult = await inspectProject(projectDir)

      expect(inspectionResult).toMatchObject({
        currentDefinition: { adoptedAt: now, configFile: configText },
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

    it('finds a config with an adopted definition in the store loaded', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, configText)
      await adoptExistingConfig()

      const inspectionResult = await inspectProject(projectDir)

      expect(inspectionResult).toMatchObject({ state: ConfigState.Loaded })
    })

    it('reads the store while another connection holds the write lock when it is read-only', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, configText)
      await adoptExistingConfig()
      const writer = openStore(projectDir)
      writer.run('BEGIN IMMEDIATE')

      const inspectionResult = await inspectProject(projectDir, { readOnly: true })
      closeStore(writer)

      expect(inspectionResult).toMatchObject({ state: ConfigState.Loaded })
    })

    it('finds a config without a store unadopted', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, configText)

      const inspectionResult = await inspectProject(projectDir)

      expect(inspectionResult).toEqual({ state: ProjectState.Unadopted })
    })

    it('finds a config with a store that holds no definition unadopted', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, configText)
      const store = openStore(projectDir)
      await migrateStore(store)
      closeStore(store)

      const inspectionResult = await inspectProject(projectDir)

      expect(inspectionResult).toEqual({ state: ProjectState.Unadopted })
    })

    it('reports a store that cannot be read next to a config, with its location', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/config.yaml`, configText)
      await Bun.write(locateStore(projectDir), 'not a database')

      const inspectionResult = await inspectProject(projectDir)

      expect(inspectionResult).toMatchObject({
        state: ProjectState.StoreUnreadable,
        storeLocation: locateStore(projectDir),
      })
    })

    it('finds a file where the agents folder belongs blocked', async () => {
      await Bun.write(resolveAgentsDir(projectDir), '')

      const inspectionResult = await inspectProject(projectDir)

      expect(inspectionResult).toEqual({
        agentsDir: resolveAgentsDir(projectDir),
        state: ProjectState.AgentsBlocked,
      })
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
