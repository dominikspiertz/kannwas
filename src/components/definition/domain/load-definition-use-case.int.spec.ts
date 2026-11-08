import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { YAML } from 'bun'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { adoptDefinition } from '../data-access'
import { createTestDefinition } from '../data-access/definition.fixtures'
import { createTestConfig } from './config.fixtures'
import { loadDefinition } from './load-definition-use-case'

describe('load-definition-use-case', () => {
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']

  beforeEach(() => {
    ;({ db, tempDir } = createDb())
  })

  afterEach(async () => {
    await destroyDb({ db, tempDir })
  })

  describe('loadDefinition', () => {
    it('reads the config of the definition', () => {
      const config = createTestConfig()
      adoptDefinition(db, createTestDefinition({ configFile: YAML.stringify(config) }))

      const definition = loadDefinition(db)

      expect(definition?.config.stages).toEqual(config.stages)
    })

    it('hands over the stored definition with it', () => {
      const adoptedDefinition = adoptDefinition(
        db,
        createTestDefinition({ configFile: YAML.stringify(createTestConfig()) })
      )

      const loaded = loadDefinition(db)

      expect(loaded?.definition).toEqual(adoptedDefinition)
    })

    it('has no config before a definition was adopted', () => {
      const definition = loadDefinition(db)
      expect(definition).toBeUndefined()
    })

    it('has no config when the stored one cannot be read', () => {
      adoptDefinition(db, createTestDefinition({ configFile: 'version: 99\n' }))

      const definition = loadDefinition(db)

      expect(definition).toBeUndefined()
    })
  })
})
