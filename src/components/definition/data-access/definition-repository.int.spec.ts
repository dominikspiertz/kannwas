import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { advanceClock, freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { createTestDefinition } from './definition.fixtures'
import {
  adoptDefinition,
  findCurrentDefinition,
  findDefinitionByHash,
  putDefinitionIfAbsent,
} from './definition-repository'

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

  describe('adopt and current', () => {
    const msBetweenAdoptions = 1000

    let now: number

    beforeEach(() => {
      now = freezeClock()
    })

    afterEach(() => {
      restoreClock()
    })

    it('adopts a new definition, which is then the current one', () => {
      const payload = createTestDefinition({ adoptedAt: now, firstSeenAt: now })

      adoptDefinition(db, payload)
      const current = findCurrentDefinition(db)

      expect(current).toEqual(payload)
    })

    it('bumps adoptedAt when a definition is adopted again, and keeps the rest', () => {
      const payload = createTestDefinition({ adoptedAt: now, firstSeenAt: now })
      const laterAdoptedAt = advanceClock(msBetweenAdoptions)

      adoptDefinition(db, payload)
      const readopted = adoptDefinition(db, {
        ...payload,
        adoptedAt: laterAdoptedAt,
        configFile: 'changed, but same hash',
        firstSeenAt: laterAdoptedAt,
      })

      expect(readopted).toEqual({ ...payload, adoptedAt: laterAdoptedAt })
    })

    it('makes a rolled-back definition the current one again', () => {
      const first = createTestDefinition({ adoptedAt: now, firstSeenAt: now })
      const secondAdoptedAt = advanceClock(msBetweenAdoptions)
      const second = createTestDefinition({
        adoptedAt: secondAdoptedAt,
        firstSeenAt: secondAdoptedAt,
      })

      const rollbackAdoptedAt = advanceClock(msBetweenAdoptions)

      adoptDefinition(db, first)
      adoptDefinition(db, second)
      adoptDefinition(db, { ...first, adoptedAt: rollbackAdoptedAt })
      const current = findCurrentDefinition(db)

      expect(current).toEqual({ ...first, adoptedAt: rollbackAdoptedAt })
    })

    it('finds no current definition before anything was adopted', () => {
      const current = findCurrentDefinition(db)
      expect(current).toBeUndefined()
    })
  })
})
