import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import type { FilePath } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { closeStore, locateStore, migrateStore, openStore, removeStore, storeExists } from './store'

describe('store', () => {
  let projectDir: FilePath

  beforeEach(() => {
    projectDir = createTempDir()
  })

  afterEach(async () => {
    await destroyTempDir(projectDir)
  })

  describe('locateStore', () => {
    it('puts the store in the instance directory of the project', () => {
      const storeLocation = locateStore(projectDir)
      expect(storeLocation).toBe(`${projectDir}/.kannwas/project.db`)
    })
  })

  describe('storeExists', () => {
    it('reports a project without a store', async () => {
      const exists = await storeExists(projectDir)
      expect(exists).toBe(false)
    })

    it('reports a project whose store was opened', async () => {
      await Bun.write(`${projectDir}/.kannwas/keep`, '')
      closeStore(openStore(projectDir))

      const exists = await storeExists(projectDir)

      expect(exists).toBe(true)
    })
  })

  describe('migrateStore', () => {
    it('creates the tables, so the store can be queried', async () => {
      await Bun.write(`${projectDir}/.kannwas/keep`, '')
      const store = openStore(projectDir)

      migrateStore(store)
      const tableNames = store.$client
        .query<{ name: string }, []>("select name from sqlite_master where type = 'table'")
        .all()
        .map(({ name }) => name)
      closeStore(store)

      expect(tableNames).toContain('definition')
    })
  })

  describe('closeStore', () => {
    it('closes the store, so it can no longer be queried', async () => {
      await Bun.write(`${projectDir}/.kannwas/keep`, '')
      const store = openStore(projectDir)
      closeStore(store)

      const queryClosedStore = () => store.$client.query('select 1').get()

      expect(queryClosedStore).toThrow()
    })
  })

  describe('removeStore', () => {
    it('removes the store file', async () => {
      await Bun.write(`${projectDir}/.kannwas/keep`, '')
      closeStore(openStore(projectDir))

      await removeStore(projectDir)

      expect(await storeExists(projectDir)).toBe(false)
    })

    it('removes the files that sit beside the store', async () => {
      await Bun.write(`${locateStore(projectDir)}-companion`, '')

      await removeStore(projectDir)

      expect(await Bun.file(`${locateStore(projectDir)}-companion`).exists()).toBe(false)
    })

    it('does nothing for a project without a store', async () => {
      const removal = removeStore(projectDir)
      await expect(removal).resolves.toBeUndefined()
    })

    it('rethrows an error that is not a missing directory', async () => {
      await Bun.write(`${projectDir}/.kannwas`, '')

      const removal = removeStore(projectDir)

      await expect(removal).rejects.toThrow(expect.objectContaining({ code: 'ENOTDIR' }))
    })
  })
})
