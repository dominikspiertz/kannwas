import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { advanceClock, freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { createTestDefinition } from './definition.fixtures'
import { adoptDefinition, findCurrentDefinition } from './definition-repository'

describe('definition-repository', () => {
  const msBetweenAdoptions = 1000

  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']
  let now: number

  beforeEach(() => {
    ;({ db, tempDir } = createDb())
    now = freezeClock()
  })

  afterEach(async () => {
    restoreClock()
    await destroyDb({ db, tempDir })
  })

  describe('adoptDefinition', () => {
    it('adopts a new definition, which is then the current one', () => {
      const payload = createTestDefinition({ adoptedAt: now, firstSeenAt: now })

      adoptDefinition(db, payload)
      const currentDefinition = findCurrentDefinition(db)

      expect(currentDefinition).toEqual(payload)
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
      const currentDefinition = findCurrentDefinition(db)

      expect(currentDefinition).toEqual({ ...first, adoptedAt: rollbackAdoptedAt })
    })
  })

  describe('findCurrentDefinition', () => {
    it('finds no current definition before anything was adopted', () => {
      const currentDefinition = findCurrentDefinition(db)
      expect(currentDefinition).toBeUndefined()
    })
  })
})
