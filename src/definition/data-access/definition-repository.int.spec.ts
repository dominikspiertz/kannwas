import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { createDb, destroyDb } from '../../shared/utils/testing/db/sqlite'
import { createTestDefinition } from './definition.fixtures'
import { findDefinitionByHash, putDefinitionIfAbsent } from './definition-repository'

describe('definition-repository', () => {
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']

  beforeEach(() => {
    ;({ db, tempDir } = createDb())
  })

  afterEach(async () => {
    await destroyDb({ db, tempDir })
  })

  it('puts a definition that is then found by its hash', () => {
    const payload = createTestDefinition()

    putDefinitionIfAbsent(db, payload)
    const found = findDefinitionByHash(db, payload.hash)

    expect(found).toEqual(payload)
  })

  it('does nothing when putting a hash that was already present', () => {
    const payload = createTestDefinition()

    putDefinitionIfAbsent(db, payload)
    putDefinitionIfAbsent(db, { ...payload, configFile: 'changed, but same hash' })
    const found = findDefinitionByHash(db, payload.hash)

    expect(found).toEqual(payload)
  })

  it('finds no definition for a hash that was never adopted', () => {
    const found = findDefinitionByHash(db, 'missing')
    expect(found).toBeUndefined()
  })
})
