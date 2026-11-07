import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { YAML } from 'bun'
import { systemFileName } from '../../../shared/utils'
import { advanceClock, freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { findCurrentDefinition } from '../data-access'
import { adoptConfig } from './adopt-definition-use-case'
import { AdoptionState } from './adopt-definition-use-case.types'
import { createTestAgent, createTestAgentFile, testSystemFileText } from './agent.fixtures'
import { createTestConfig } from './config.fixtures'
import { ConfigState } from './config.types'
import { AgentProblem } from './resolve-agent-service.types'

const msBetweenAdoptions = 1000

describe('adopt-definition-use-case', () => {
  describe('adoptConfig', () => {
    let db: ReturnType<typeof createDb>['db']
    let tempDir: ReturnType<typeof createDb>['tempDir']
    let now: number
    let firstConfigText: string
    let secondConfigText: string
    let agent: ReturnType<typeof createTestAgent>
    let agentFile: ReturnType<typeof createTestAgentFile>
    let agentConfigText: string

    beforeEach(() => {
      ;({ db, tempDir } = createDb())
      now = freezeClock()
      firstConfigText = YAML.stringify(createTestConfig())
      secondConfigText = YAML.stringify(createTestConfig())
      agent = createTestAgent()
      agentFile = createTestAgentFile(agent)
      agentConfigText = YAML.stringify(
        createTestConfig({ stages: [{ agent: agent.id, id: 'doing', label: 'Doing' }] })
      )
    })

    afterEach(async () => {
      restoreClock()
      await destroyDb({ db, tempDir })
    })

    it('adopts the first config, keeping its text as written', () => {
      const configText = `# why\n${firstConfigText}`

      const adoption = adoptConfig(db, {
        agentFiles: [],
        configText,
        now,
        systemPrompt: testSystemFileText,
      })

      expect(adoption).toMatchObject({
        definition: {
          adoptedAt: now,
          agentFiles: {},
          configFile: configText,
          firstSeenAt: now,
        },
        state: AdoptionState.Adopted,
      })
    })

    it('stores the framework rules beside the agent files', () => {
      const adoption = adoptConfig(db, {
        agentFiles: [agentFile],
        configText: agentConfigText,
        now,
        systemPrompt: testSystemFileText,
      })

      expect(adoption).toMatchObject({
        definition: {
          agentFiles: {
            [agentFile.fileName]: agentFile.text,
            [systemFileName]: testSystemFileText,
          },
        },
      })
    })

    it('adopts a new definition when only the framework rules change', () => {
      adoptConfig(db, { agentFiles: [], configText: firstConfigText, now, systemPrompt: 'one' })

      const adoption = adoptConfig(db, {
        agentFiles: [],
        configText: firstConfigText,
        now,
        systemPrompt: 'two',
      })

      expect(adoption.state).toBe(AdoptionState.Adopted)
    })

    it('makes the first config the current definition', () => {
      adoptConfig(db, {
        agentFiles: [],
        configText: firstConfigText,
        now,
        systemPrompt: testSystemFileText,
      })

      const currentDefinition = findCurrentDefinition(db)

      expect(currentDefinition).toMatchObject({ configFile: firstConfigText })
    })

    it('adopts nothing when the same config is found again', () => {
      adoptConfig(db, {
        agentFiles: [],
        configText: firstConfigText,
        now,
        systemPrompt: testSystemFileText,
      })
      const laterNow = advanceClock(msBetweenAdoptions)

      const adoption = adoptConfig(db, {
        agentFiles: [],
        configText: firstConfigText,
        now: laterNow,
        systemPrompt: testSystemFileText,
      })

      expect(adoption).toMatchObject({
        definition: { adoptedAt: now },
        state: AdoptionState.Unchanged,
      })
    })

    it('adopts nothing for a comment-only edit, and keeps the text that was adopted', () => {
      adoptConfig(db, {
        agentFiles: [],
        configText: firstConfigText,
        now,
        systemPrompt: testSystemFileText,
      })
      const laterNow = advanceClock(msBetweenAdoptions)

      const adoption = adoptConfig(db, {
        agentFiles: [],
        configText: `# a comment\n${firstConfigText}`,
        now: laterNow,
        systemPrompt: testSystemFileText,
      })

      expect(adoption).toMatchObject({
        definition: { configFile: firstConfigText },
        state: AdoptionState.Unchanged,
      })
    })

    it('adopts a changed config as the new current definition', () => {
      adoptConfig(db, {
        agentFiles: [],
        configText: firstConfigText,
        now,
        systemPrompt: testSystemFileText,
      })
      const laterNow = advanceClock(msBetweenAdoptions)

      const adoption = adoptConfig(db, {
        agentFiles: [],
        configText: secondConfigText,
        now: laterNow,
        systemPrompt: testSystemFileText,
      })

      expect(adoption).toMatchObject({
        definition: { adoptedAt: laterNow, configFile: secondConfigText },
        state: AdoptionState.Adopted,
      })
    })

    it('adopts a changed agent file as a new definition', () => {
      adoptConfig(db, {
        agentFiles: [agentFile],
        configText: agentConfigText,
        now,
        systemPrompt: testSystemFileText,
      })
      const laterNow = advanceClock(msBetweenAdoptions)
      const changedAgentFile = createTestAgentFile(agent, 'Another prompt.')

      const adoption = adoptConfig(db, {
        agentFiles: [changedAgentFile],
        configText: agentConfigText,
        now: laterNow,
        systemPrompt: testSystemFileText,
      })

      expect(adoption).toMatchObject({ state: AdoptionState.Adopted })
    })

    it('stores the file of each agent a stage names, by file name', () => {
      const adoption = adoptConfig(db, {
        agentFiles: [agentFile],
        configText: agentConfigText,
        now,
        systemPrompt: testSystemFileText,
      })

      expect(adoption).toMatchObject({
        definition: { agentFiles: { [agentFile.fileName]: agentFile.text } },
      })
    })

    it('adopts nothing new when only a file no stage names changes', () => {
      adoptConfig(db, {
        agentFiles: [],
        configText: firstConfigText,
        now,
        systemPrompt: testSystemFileText,
      })
      const laterNow = advanceClock(msBetweenAdoptions)

      const adoption = adoptConfig(db, {
        agentFiles: [agentFile],
        configText: firstConfigText,
        now: laterNow,
        systemPrompt: testSystemFileText,
      })

      expect(adoption).toMatchObject({ state: AdoptionState.Unchanged })
    })

    it('refuses a config whose agent has no file, and names the problem', () => {
      const adoption = adoptConfig(db, {
        agentFiles: [],
        configText: agentConfigText,
        now,
        systemPrompt: testSystemFileText,
      })

      expect(adoption).toEqual({
        problems: [{ agent: agent.id, problem: AgentProblem.Missing }],
        state: AdoptionState.AgentsRefused,
      })
    })

    it('keeps the last good definition when its agent file goes missing', () => {
      adoptConfig(db, {
        agentFiles: [agentFile],
        configText: agentConfigText,
        now,
        systemPrompt: testSystemFileText,
      })
      const lastGoodDefinition = findCurrentDefinition(db)
      const laterNow = advanceClock(msBetweenAdoptions)

      adoptConfig(db, {
        agentFiles: [],
        configText: agentConfigText,
        now: laterNow,
        systemPrompt: testSystemFileText,
      })

      expect(findCurrentDefinition(db)).toEqual(lastGoodDefinition)
    })

    it('moves the adoption time forward when an earlier definition comes back', () => {
      adoptConfig(db, {
        agentFiles: [],
        configText: firstConfigText,
        now,
        systemPrompt: testSystemFileText,
      })
      const secondNow = advanceClock(msBetweenAdoptions)
      adoptConfig(db, {
        agentFiles: [],
        configText: secondConfigText,
        now: secondNow,
        systemPrompt: testSystemFileText,
      })
      const rollbackNow = advanceClock(msBetweenAdoptions)

      const adoption = adoptConfig(db, {
        agentFiles: [],
        configText: firstConfigText,
        now: rollbackNow,
        systemPrompt: testSystemFileText,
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
      const adoption = adoptConfig(db, {
        agentFiles: [],
        configText,
        now,
        systemPrompt: testSystemFileText,
      })

      expect(adoption).toMatchObject({
        parseResult: { state: expectedState },
        state: AdoptionState.ConfigRefused,
      })
    })

    it('adopts nothing from a refused config', () => {
      adoptConfig(db, { agentFiles: [], configText: '', now, systemPrompt: testSystemFileText })

      const currentDefinition = findCurrentDefinition(db)

      expect(currentDefinition).toBeUndefined()
    })

    it('keeps the last good definition when a broken config is refused', () => {
      adoptConfig(db, {
        agentFiles: [],
        configText: firstConfigText,
        now,
        systemPrompt: testSystemFileText,
      })
      const lastGoodDefinition = findCurrentDefinition(db)
      const laterNow = advanceClock(msBetweenAdoptions)

      adoptConfig(db, {
        agentFiles: [],
        configText: 'version: 1\n',
        now: laterNow,
        systemPrompt: testSystemFileText,
      })

      expect(findCurrentDefinition(db)).toEqual(lastGoodDefinition)
    })
  })
})
