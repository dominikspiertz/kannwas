import { Database } from 'bun:sqlite'
import { beforeEach, describe, expect, it } from 'bun:test'
import { drizzle } from 'drizzle-orm/bun-sqlite'
import { migrate } from '../migrate/migrate'

describe('migrations', () => {
  let db: Database

  beforeEach(() => {
    db = new Database(':memory:', { create: true, strict: true })
    db.run('PRAGMA auto_vacuum = INCREMENTAL')

    migrate(drizzle(db))
  })

  describe('migrate', () => {
    it('creates every table with the STRICT option', () => {
      const result = db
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
      const result = db.query<{ integrity_check: string }, []>('PRAGMA integrity_check').get()
      expect(result?.integrity_check).toBe('ok')
    })

    it('drops the redundant rowid b-tree on lease and event', () => {
      const result = db
        .query(`
          SELECT name
          FROM pragma_table_list
          WHERE wr = 1
          ORDER BY name
        `)
        .all()

      expect(result).toEqual([{ name: 'event' }, { name: 'lease' }])
    })
  })
})
