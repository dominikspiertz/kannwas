import { Database } from 'bun:sqlite'
import type { Mock } from 'bun:test'
import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { drizzle } from 'drizzle-orm/bun-sqlite'
import * as Migrator from 'drizzle-orm/bun-sqlite/migrator'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { openDb } from '../open'
import { migrate, shouldBackupBeforeMigrate } from './migrate'

describe('migrate', () => {
  describe('migrate', () => {
    let migrateFn: Mock<typeof Migrator.migrate>
    let db: Parameters<typeof migrate>[0]

    beforeEach(() => {
      migrateFn = mock(() => undefined)
      spyOn(Migrator, 'migrate').mockImplementation(migrateFn)
      db = drizzle(new Database(':memory:'))
    })

    afterEach(() => {
      db.$client.close()
    })

    it('calls drizzle migrate with the resolved migrations folder', () => {
      migrate(db)

      expect(migrateFn).toHaveBeenNthCalledWith(1, db, {
        migrationsFolder: `${import.meta.dir}/../migrations`,
      })
    })
  })

  describe(shouldBackupBeforeMigrate.name, () => {
    let db: ReturnType<typeof createDb>['db']
    let tempDir: ReturnType<typeof createDb>['tempDir']

    beforeEach(() => {
      ;({ db, tempDir } = createDb())
    })

    afterEach(async () => {
      await destroyDb({ db, tempDir })
    })

    describe('a store that no migration has touched', () => {
      let emptyDb: ReturnType<typeof openDb>

      beforeEach(() => {
        emptyDb = openDb(':memory:')
      })

      afterEach(() => {
        emptyDb.$client.close()
      })

      it('skips the backup', () => {
        const shouldBackup = shouldBackupBeforeMigrate(emptyDb)
        expect(shouldBackup).toBe(false)
      })
    })

    it('skips the backup of a store whose migration table holds no migration', () => {
      db.$client.run('DELETE FROM __drizzle_migrations')

      const shouldBackup = shouldBackupBeforeMigrate(db)

      expect(shouldBackup).toBe(false)
    })

    it('skips the backup of a store that holds every migration', () => {
      const shouldBackup = shouldBackupBeforeMigrate(db)
      expect(shouldBackup).toBe(false)
    })

    it('backs up a store that holds an earlier migration than the latest', () => {
      db.$client.run('UPDATE __drizzle_migrations SET created_at = 0')

      const shouldBackup = shouldBackupBeforeMigrate(db)

      expect(shouldBackup).toBe(true)
    })
  })
})
