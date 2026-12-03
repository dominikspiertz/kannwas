import { Database } from 'bun:sqlite'
import type { Mock } from 'bun:test'
import { beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { drizzle } from 'drizzle-orm/bun-sqlite'
import * as Migrator from 'drizzle-orm/bun-sqlite/migrator'

describe('migrate', () => {
  let migrateFn: Mock<typeof Migrator.migrate>

  beforeEach(() => {
    migrateFn = mock(() => undefined)
    spyOn(Migrator, 'migrate').mockImplementation(migrateFn)
  })

  describe('migrate', () => {
    it('calls drizzle migrate with the resolved migrations folder', async () => {
      const { migrate } = await import('./migrate')
      const db = drizzle(new Database(':memory:'))

      migrate(db)

      expect(migrateFn).toHaveBeenNthCalledWith(1, db, {
        migrationsFolder: `${import.meta.dir}/../migrations`,
      })
    })
  })
})
