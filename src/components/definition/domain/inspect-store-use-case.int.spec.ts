import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { closeStore, migrateStore, openStore } from '../../../db'
import type { FilePath } from '../../../shared/utils'
import { resolveInstanceDir } from '../../../shared/utils'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { adoptConfig } from './adopt-definition-use-case'
import { testProjectPrompt, testSystemPrompt } from './agent.fixtures'
import { createTestConfig } from './config.fixtures'
import { renderConfigFile } from './config-file-service'
import { inspectStore } from './inspect-store-use-case'
import { StoreState } from './inspect-store-use-case.types'

describe('inspect-store-use-case', () => {
  describe('inspectStore', () => {
    let projectDir: FilePath
    let now: number

    const createMigratedStore = async () => {
      const store = openStore(projectDir)
      await migrateStore(store)

      return store
    }

    beforeEach(async () => {
      projectDir = createTempDir()
      now = freezeClock()
      await Bun.$`mkdir -p ${resolveInstanceDir(projectDir)}`
    })

    afterEach(async () => {
      restoreClock()
      await destroyTempDir(projectDir)
    })

    it('finds no store in a directory without one', async () => {
      const inspection = await inspectStore(projectDir)
      expect(inspection.state).toBe(StoreState.Missing)
    })

    it('creates no store file while it looks', async () => {
      await inspectStore(projectDir)

      const hasStore = await Bun.file(`${resolveInstanceDir(projectDir)}/project.db`).exists()

      expect(hasStore).toBe(false)
    })

    it('calls a migrated store without a definition ready', async () => {
      closeStore(await createMigratedStore())

      const inspection = await inspectStore(projectDir)

      expect(inspection).toEqual({ currentDefinition: undefined, state: StoreState.Ready })
    })

    it('hands over the definition a ready store holds', async () => {
      const store = await createMigratedStore()
      const configText = renderConfigFile({
        board: createTestConfig().board,
        harnesses: createTestConfig().harnesses,
        stages: createTestConfig().stages,
      })
      adoptConfig(store, {
        agentFiles: [],
        configText,
        now,
        projectPrompt: testProjectPrompt,
        systemPrompt: testSystemPrompt,
      })
      closeStore(store)

      const inspection = await inspectStore(projectDir)

      expect(inspection).toMatchObject({
        currentDefinition: { adoptedAt: now },
        state: StoreState.Ready,
      })
    })

    it('calls a store the migrations never reached unreadable', async () => {
      closeStore(openStore(projectDir))

      const inspection = await inspectStore(projectDir)

      expect(inspection.state).toBe(StoreState.Unreadable)
    })

    it('calls a store another connection holds locked', async () => {
      const holder = await createMigratedStore()
      holder.$client.run('BEGIN EXCLUSIVE')

      const inspection = await inspectStore(projectDir)

      closeStore(holder)

      expect(inspection.state).toBe(StoreState.Locked)
    })
  })
})
