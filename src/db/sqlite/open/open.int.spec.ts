import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'

describe('open', () => {
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']

  beforeEach(() => {
    ;({ db, tempDir } = createDb())
  })

  afterEach(async () => {
    await destroyDb({ db, tempDir })
  })

  it('creates the database file', async () => {
    expect(await Bun.file(db.$client.filename).exists()).toBe(true)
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
})
