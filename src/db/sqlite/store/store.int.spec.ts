import { Database } from 'bun:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import type { FilePath } from '../../../shared/utils'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import {
  checkStoreIntegrity,
  closeStore,
  locateStore,
  migrateStore,
  openStore,
  removeStore,
  storeExists,
} from './store'

describe('store', () => {
  let projectDir: FilePath
  let now: number

  beforeEach(() => {
    now = freezeClock()
    projectDir = createTempDir()
  })

  afterEach(async () => {
    restoreClock()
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

      await migrateStore(store)
      const tableNames = store.$client
        .query<{ name: string }, []>("select name from sqlite_master where type = 'table'")
        .all()
        .map(({ name }) => name)
      closeStore(store)

      expect(tableNames).toContain('definition')
    })

    it('takes no backup of a store that has no migration yet', async () => {
      await Bun.write(`${projectDir}/.kannwas/keep`, '')
      const store = openStore(projectDir)

      await migrateStore(store)
      closeStore(store)
      const hasBackup = await Bun.file(
        `${projectDir}/.kannwas/backups/project.db.${now}.bak`
      ).exists()

      expect(hasBackup).toBe(false)
    })

    it('takes no backup when no migration is pending', async () => {
      await Bun.write(`${projectDir}/.kannwas/keep`, '')
      const store = openStore(projectDir)
      await migrateStore(store)

      await migrateStore(store)
      closeStore(store)
      const hasBackup = await Bun.file(
        `${projectDir}/.kannwas/backups/project.db.${now}.bak`
      ).exists()

      expect(hasBackup).toBe(false)
    })

    describe('with a migration pending on a store that holds data', () => {
      let store: Awaited<ReturnType<typeof openStore>>

      beforeEach(async () => {
        await Bun.write(`${projectDir}/.kannwas/keep`, '')
        store = openStore(projectDir)
        await migrateStore(store)
        // The store looks as if it was migrated before the newest migration existed.
        store.$client.run('UPDATE __drizzle_migrations SET created_at = 0')
      })

      afterEach(() => {
        closeStore(store)
      })

      it('takes a backup before it applies the migration', async () => {
        // Applying the migration again fails on the tables it made, which the backup outlives.
        await Promise.allSettled([migrateStore(store)])
        const hasBackup = await Bun.file(
          `${projectDir}/.kannwas/backups/project.db.${now}.bak`
        ).exists()

        expect(hasBackup).toBe(true)
      })

      it('takes a backup that holds the tables of the store', async () => {
        await Promise.allSettled([migrateStore(store)])
        const backup = new Database(`${projectDir}/.kannwas/backups/project.db.${now}.bak`, {
          readonly: true,
        })
        const tableNames = backup
          .query<{ name: string }, []>("select name from sqlite_master where type = 'table'")
          .all()
          .map(({ name }) => name)
        backup.close()

        expect(tableNames).toContain('definition')
      })
    })
  })

  describe('closeStore', () => {
    it('closes the store, so it can no longer be queried', async () => {
      await Bun.write(`${projectDir}/.kannwas/keep`, '')
      const store = openStore(projectDir)
      closeStore(store)

      const queryClosedStore = () => store.$client.query('select 1').get()

      expect(queryClosedStore).toThrow('Cannot use a closed database')
    })
  })

  describe('removeStore', () => {
    it('removes the store file', async () => {
      await Bun.write(`${projectDir}/.kannwas/keep`, '')
      closeStore(openStore(projectDir))

      await removeStore(projectDir)
      const hasStore = await storeExists(projectDir)

      expect(hasStore).toBe(false)
    })

    it('removes the files that sit beside the store', async () => {
      await Bun.write(`${locateStore(projectDir)}-companion`, '')

      await removeStore(projectDir)
      const hasCompanionFile = await Bun.file(`${locateStore(projectDir)}-companion`).exists()

      expect(hasCompanionFile).toBe(false)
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

  describe('checkStoreIntegrity', () => {
    const bytesPerPage = 4096
    const firstDamagedPageNumber = 2
    const damagedPageNumbers = [
      firstDamagedPageNumber,
      firstDamagedPageNumber + 1,
      firstDamagedPageNumber + 2,
    ]
    const damageOffset = 20
    const damageLength = 64
    const damageByteValue = 0xff

    const createMigratedStore = async () => {
      await Bun.write(`${projectDir}/.kannwas/keep`, '')
      const store = openStore(projectDir)
      await migrateStore(store)
      // leave every page in the store file, where the damage below lands
      store.$client.run('PRAGMA wal_checkpoint')

      return store
    }

    const damageStorePages = async () => {
      const bytes = new Uint8Array(await Bun.file(locateStore(projectDir)).arrayBuffer())

      for (const pageNumber of damagedPageNumbers) {
        bytes.fill(
          damageByteValue,
          (pageNumber - 1) * bytesPerPage + damageOffset,
          (pageNumber - 1) * bytesPerPage + damageOffset + damageLength
        )
      }

      await Bun.write(locateStore(projectDir), bytes)
    }

    it('finds nothing wrong with a sound store', async () => {
      const store = await createMigratedStore()

      const findings = checkStoreIntegrity(store)
      closeStore(store)

      expect(findings).toEqual([])
    })

    it('lists what is wrong with a store whose pages are damaged', async () => {
      closeStore(await createMigratedStore())
      await damageStorePages()
      const store = openStore(projectDir, { readOnly: true })

      const findings = checkStoreIntegrity(store)
      closeStore(store)

      // SQLite reports the damage of the main database as one finding under its heading.
      expect(findings).toEqual([expect.stringContaining('*** in database main ***')])
    })
  })
})
