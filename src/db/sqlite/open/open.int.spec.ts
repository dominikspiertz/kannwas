import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { openDb } from './open'

describe('open', () => {
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']

  beforeEach(() => {
    ;({ db, tempDir } = createDb())
  })

  afterEach(async () => {
    await destroyDb({ db, tempDir })
  })

  describe('openDb', () => {
    it('creates the database file', async () => {
      const hasDbFile = await Bun.file(db.$client.filename).exists()
      expect(hasDbFile).toBe(true)
    })

    it('sets the journal mode to wal', () => {
      const result = db.get<[string]>('PRAGMA journal_mode')
      expect(result?.[0]).toBe('wal')
    })

    it('sets auto_vacuum to incremental', () => {
      const result = db.get<[number]>('PRAGMA auto_vacuum')
      expect(result?.[0]).toBe(2)
    })

    it('turns foreign keys on', () => {
      const result = db.get<[number]>('PRAGMA foreign_keys')
      expect(result?.[0]).toBe(1)
    })

    it('sets synchronous to normal', () => {
      const result = db.get<[number]>('PRAGMA synchronous')
      expect(result?.[0]).toBe(1)
    })

    it('sets the busy timeout to 5000ms', () => {
      const busyTimeoutMs = 5000

      const result = db.get<[number]>('PRAGMA busy_timeout')

      expect(result?.[0]).toBe(busyTimeoutMs)
    })

    it('turns trusted schema off', () => {
      const result = db.get<[number]>('PRAGMA trusted_schema')
      expect(result?.[0]).toBe(0)
    })

    describe('a read-only open', () => {
      let readOnlyDb: ReturnType<typeof openDb>

      // a write lands in the `-wal` file first and reaches the main file only at a checkpoint
      const readFiles = async () =>
        await Promise.all(
          ['', '-wal'].map(
            async suffix =>
              new Uint8Array(await Bun.file(`${db.$client.filename}${suffix}`).arrayBuffer())
          )
        )

      beforeEach(() => {
        db.run('CREATE TABLE note (text TEXT) STRICT')
        db.run("INSERT INTO note VALUES ('kept')")
      })

      afterEach(() => {
        readOnlyDb.$client.close()
      })

      it('cannot write', () => {
        readOnlyDb = openDb(db.$client.filename, { readOnly: true })

        const writeNote = () => readOnlyDb.run("INSERT INTO note VALUES ('x')")

        expect(writeNote).toThrow(
          expect.objectContaining({ cause: expect.objectContaining({ code: 'SQLITE_READONLY' }) })
        )
      })

      it('leaves the files of the database as they are', async () => {
        const files = await readFiles()

        readOnlyDb = openDb(db.$client.filename, { readOnly: true })
        const filesAfterOpen = await readFiles()

        expect(filesAfterOpen).toEqual(files)
      })

      it('reads while another connection holds the write lock', () => {
        db.run('BEGIN IMMEDIATE')
        readOnlyDb = openDb(db.$client.filename, { readOnly: true })

        const notes = readOnlyDb.$client.query('SELECT text FROM note').all()

        expect(notes).toEqual([{ text: 'kept' }])
      })
    })
  })
})
