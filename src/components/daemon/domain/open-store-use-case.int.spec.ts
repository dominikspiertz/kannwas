import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import * as Db from '../../../db'
import type { FilePath } from '../../../shared/utils'
import { resolveInstanceDir } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { inspectStore } from '../../definition'
import { DaemonUnavailableError } from './daemon.errors'
import { DaemonProblem } from './daemon.types'
import { openStore } from './open-store-use-case'

describe('open-store-use-case', () => {
  describe('openStore', () => {
    let projectDir: FilePath

    const openProjectStore = async () => openStore(projectDir, await inspectStore(projectDir))

    const createStoreFile = async () => {
      const store = Db.openStore(projectDir)
      await Db.migrateStore(store)

      return store
    }

    beforeEach(async () => {
      projectDir = createTempDir()
      await Bun.$`mkdir -p ${resolveInstanceDir(projectDir)}`
    })

    afterEach(async () => {
      await destroyTempDir(projectDir)
    })

    it('opens a store that was migrated', async () => {
      Db.closeStore(await createStoreFile())

      const store = await openProjectStore()

      expect(store).toBeDefined()
      Db.closeStore(store)
    })

    it('refuses a project without a store file', async () => {
      const openMissing = openProjectStore()

      await expect(openMissing).rejects.toThrow(
        expect.objectContaining({
          unavailableDaemon: expect.objectContaining({ problem: DaemonProblem.StoreMissing }),
        })
      )
    })

    it('creates no store file when it refuses a missing one', async () => {
      await Promise.allSettled([openProjectStore()])

      const hasStore = await Bun.file(`${resolveInstanceDir(projectDir)}/project.db`).exists()

      expect(hasStore).toBe(false)
    })

    it('refuses a store the migrations never reached', async () => {
      Db.closeStore(Db.openStore(projectDir))

      const openUnmigrated = openProjectStore()

      await expect(openUnmigrated).rejects.toThrow(
        expect.objectContaining({
          unavailableDaemon: expect.objectContaining({ problem: DaemonProblem.StoreUnusable }),
        })
      )
    })

    it('refuses a store another process holds', async () => {
      const holder = await createStoreFile()
      holder.$client.run('BEGIN EXCLUSIVE')

      const openHeld = openProjectStore()

      await expect(openHeld).rejects.toThrow(DaemonUnavailableError)
      Db.closeStore(holder)
    })
  })
})
