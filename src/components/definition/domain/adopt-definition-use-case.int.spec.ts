import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { YAML } from 'bun'
import { advanceClock, freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { findCurrentDefinition } from '../data-access'
import { adoptConfig } from './adopt-definition-use-case'
import { AdoptionState } from './adopt-definition-use-case.types'
import { createTestConfig } from './config.fixtures'
import { ConfigState } from './config.types'

const agentFiles = { 'system.md': 'You are an agent.' }
const msBetweenAdoptions = 1000

describe('adopt-definition-use-case', () => {
  describe('adoptConfig', () => {
    let db: ReturnType<typeof createDb>['db']
    let tempDir: ReturnType<typeof createDb>['tempDir']
    let now: number
    let firstConfigText: string
    let secondConfigText: string

    beforeEach(() => {
      ;({ db, tempDir } = createDb())
      now = freezeClock()
      firstConfigText = YAML.stringify(createTestConfig())
      secondConfigText = YAML.stringify(createTestConfig())
    })

    afterEach(async () => {
      restoreClock()
      await destroyDb({ db, tempDir })
    })

    it('adopts the first config, keeping its text as written', () => {
      const configText = `# why\n${firstConfigText}`

      const adoption = adoptConfig(db, { agentFiles, configText, now })

      expect(adoption).toMatchObject({
        definition: {
          adoptedAt: now,
          agentFiles: JSON.stringify(agentFiles),
          configFile: configText,
          firstSeenAt: now,
        },
        state: AdoptionState.Adopted,
      })
    })

    it('makes the first config the current definition', () => {
      adoptConfig(db, { agentFiles, configText: firstConfigText, now })

      const currentDefinition = findCurrentDefinition(db)

      expect(currentDefinition).toMatchObject({ configFile: firstConfigText })
    })

    it('adopts nothing when the same config is found again', () => {
      adoptConfig(db, { agentFiles, configText: firstConfigText, now })
      const laterNow = advanceClock(msBetweenAdoptions)

      const adoption = adoptConfig(db, { agentFiles, configText: firstConfigText, now: laterNow })

      expect(adoption).toMatchObject({
        definition: { adoptedAt: now },
        state: AdoptionState.Unchanged,
      })
    })

    it('adopts nothing for a comment-only edit, and keeps the text that was adopted', () => {
      adoptConfig(db, { agentFiles, configText: firstConfigText, now })
      const laterNow = advanceClock(msBetweenAdoptions)

      const adoption = adoptConfig(db, {
        agentFiles,
        configText: `# a comment\n${firstConfigText}`,
        now: laterNow,
      })

      expect(adoption).toMatchObject({
        definition: { configFile: firstConfigText },
        state: AdoptionState.Unchanged,
      })
    })

    it('adopts a changed config as the new current definition', () => {
      adoptConfig(db, { agentFiles, configText: firstConfigText, now })
      const laterNow = advanceClock(msBetweenAdoptions)

      const adoption = adoptConfig(db, {
        agentFiles,
        configText: secondConfigText,
        now: laterNow,
      })

      expect(adoption).toMatchObject({
        definition: { adoptedAt: laterNow, configFile: secondConfigText },
        state: AdoptionState.Adopted,
      })
    })

    it('adopts a changed agent file as a new definition', () => {
      adoptConfig(db, { agentFiles, configText: firstConfigText, now })
      const laterNow = advanceClock(msBetweenAdoptions)

      const adoption = adoptConfig(db, {
        agentFiles: { 'system.md': 'You are another agent.' },
        configText: firstConfigText,
        now: laterNow,
      })

      expect(adoption).toMatchObject({ state: AdoptionState.Adopted })
    })

    it('moves the adoption time forward when an earlier definition comes back', () => {
      adoptConfig(db, { agentFiles, configText: firstConfigText, now })
      const secondNow = advanceClock(msBetweenAdoptions)
      adoptConfig(db, { agentFiles, configText: secondConfigText, now: secondNow })
      const rollbackNow = advanceClock(msBetweenAdoptions)

      const adoption = adoptConfig(db, {
        agentFiles,
        configText: firstConfigText,
        now: rollbackNow,
      })

      expect(adoption).toMatchObject({
        definition: { adoptedAt: rollbackNow, firstSeenAt: now },
        state: AdoptionState.Adopted,
      })
    })

    it.each([
      ['an empty file', '', ConfigState.Empty],
      ['a newer version', 'version: 99\n', ConfigState.Future],
      ['a file with problems', 'version: 1\n', ConfigState.Invalid],
    ])('refuses %s', (_, configText, expectedState) => {
      const adoption = adoptConfig(db, { agentFiles, configText, now })

      expect(adoption).toMatchObject({
        parseResult: { state: expectedState },
        state: AdoptionState.Refused,
      })
    })

    it('adopts nothing from a refused config', () => {
      adoptConfig(db, { agentFiles, configText: '', now })

      const currentDefinition = findCurrentDefinition(db)

      expect(currentDefinition).toBeUndefined()
    })

    it('keeps the last good definition when a broken config is refused', () => {
      adoptConfig(db, { agentFiles, configText: firstConfigText, now })
      const lastGoodDefinition = findCurrentDefinition(db)
      const laterNow = advanceClock(msBetweenAdoptions)

      adoptConfig(db, { agentFiles, configText: 'version: 1\n', now: laterNow })

      expect(findCurrentDefinition(db)).toEqual(lastGoodDefinition)
    })
  })
})
