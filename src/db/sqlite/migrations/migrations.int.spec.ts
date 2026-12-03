import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'

describe('migrations', () => {
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']

  beforeEach(() => {
    ;({ db, tempDir } = createDb())
  })

  afterEach(async () => {
    await destroyDb({ db, tempDir })
  })

  describe('migrate', () => {
    it('applies at least one migration', () => {
      const result = db.$client
        .query(`
          SELECT count(*) as count
          FROM sqlite_master
          WHERE type = 'table'
            AND name NOT LIKE 'sqlite_%'
            AND name != '__drizzle_migrations'
        `)
        .get() as { count: number }

      expect(result.count).toBeGreaterThan(0)
    })

    it('creates every table with the STRICT option', () => {
      const result = db.$client
        .query(`
          SELECT name
          FROM pragma_table_list
          WHERE type = 'table'
            AND strict = 0
            AND name NOT LIKE 'sqlite_%'
            AND name != '__drizzle_migrations'
        `)
        .all()

      expect(result).toEqual([])
    })

    it('passes an integrity check', () => {
      const result = db.$client
        .query<{ integrity_check: string }, []>('PRAGMA integrity_check')
        .get()
      expect(result?.integrity_check).toBe('ok')
    })
  })
})
