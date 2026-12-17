import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { YAML } from 'bun'
import {
  assetsDir,
  promptFileName,
  resolveAgentsDir,
  resolveInstanceDir,
  resolveProjectPromptFilePath,
} from '../../../shared/utils'
import { freezeClock, restoreClock } from '../../../shared/utils/testing/clock'
import { createDb, destroyDb } from '../../../shared/utils/testing/db/sqlite'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { findCurrentDefinition } from '../data-access'
import { AdoptionState } from './adopt-definition-use-case.types'
import { createTestAgent, createTestAgentFile } from './agent.fixtures'
import { createTestConfig } from './config.fixtures'
import { ConfigState } from './config.types'
import { syncDefinition } from './sync-definition-use-case'

describe('sync-definition-use-case', () => {
  const agent = createTestAgent()
  const agentFile = createTestAgentFile(agent, 'You implement.')
  const configText = YAML.stringify(
    createTestConfig({ stages: [{ agent: agent.id, id: 'doing', label: 'Doing' }] })
  )

  let now: number
  let db: ReturnType<typeof createDb>['db']
  let tempDir: ReturnType<typeof createDb>['tempDir']
  let projectDir: string

  const writeProjectFile = (path: string, text: string) => Bun.write(path, text)

  beforeEach(async () => {
    now = freezeClock()
    ;({ db, tempDir } = createDb())
    projectDir = createTempDir()
    await writeProjectFile(`${resolveInstanceDir(projectDir)}/config.yaml`, configText)
    await writeProjectFile(`${resolveAgentsDir(projectDir)}/${agentFile.fileName}`, agentFile.text)
  })

  afterEach(async () => {
    restoreClock()
    await destroyDb({ db, tempDir })
    await destroyTempDir(projectDir)
  })

  describe('syncDefinition', () => {
    it('adopts the config and the agent files of the project', async () => {
      const { adoption } = await syncDefinition(db, { now, projectDir })

      expect(adoption).toMatchObject({
        definition: {
          agentFiles: { [agentFile.fileName]: agentFile.text },
          configFile: configText,
        },
        state: AdoptionState.Adopted,
      })
    })

    it('adopts the prompt file of the project as its project prompt', async () => {
      await writeProjectFile(resolveProjectPromptFilePath(projectDir), 'Our rules.\n')

      await syncDefinition(db, { now, projectDir })

      const currentDefinition = findCurrentDefinition(db)

      expect(currentDefinition?.projectPrompt).toBe('Our rules.')
    })

    it('keeps the project prompt out of the system prompt', async () => {
      await writeProjectFile(resolveProjectPromptFilePath(projectDir), 'Our rules.')

      await syncDefinition(db, { now, projectDir })

      const currentDefinition = findCurrentDefinition(db)

      expect(currentDefinition?.systemPrompt).not.toContain('Our rules.')
    })

    it('adopts the system prompt the binary ships', async () => {
      await syncDefinition(db, { now, projectDir })

      const currentDefinition = findCurrentDefinition(db)

      expect(currentDefinition?.systemPrompt).toBe(
        (await Bun.file(`${assetsDir}/${promptFileName}`).text()).trim()
      )
    })

    it('adopts nothing when the files did not change', async () => {
      await syncDefinition(db, { now, projectDir })

      const { adoption } = await syncDefinition(db, { now, projectDir })

      expect(adoption.state).toBe(AdoptionState.Unchanged)
    })

    it('adopts an agent file that was edited', async () => {
      await syncDefinition(db, { now, projectDir })
      const editedFile = createTestAgentFile(agent, 'You implement it differently.')
      await writeProjectFile(
        `${resolveAgentsDir(projectDir)}/${agentFile.fileName}`,
        editedFile.text
      )

      const { adoption } = await syncDefinition(db, { now, projectDir })

      expect(adoption.state).toBe(AdoptionState.Adopted)
    })

    it('refuses a config that names an agent with no file', async () => {
      await Bun.file(`${resolveAgentsDir(projectDir)}/${agentFile.fileName}`).delete()

      const { adoption } = await syncDefinition(db, { now, projectDir })

      expect(adoption.state).toBe(AdoptionState.AgentsRefused)
    })

    it('refuses a project that has no config file, instead of throwing', async () => {
      await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).delete()

      const { adoption } = await syncDefinition(db, { now, projectDir })

      expect(adoption).toEqual({
        state: AdoptionState.ConfigRefused,
        unusableConfig: { state: ConfigState.Missing },
      })
    })

    it('names the config file that does not parse', async () => {
      const configPath = `${resolveInstanceDir(projectDir)}/config.yaml`
      await writeProjectFile(configPath, 'stages: [\n')

      const { adoption } = await syncDefinition(db, { now, projectDir })

      expect(adoption).toMatchObject({
        unusableConfig: { path: configPath, state: ConfigState.Invalid },
      })
    })

    it('has no definition when nothing was ever adopted and the files are refused', async () => {
      await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).delete()

      const { definition } = await syncDefinition(db, { now, projectDir })

      expect(definition).toBeUndefined()
    })

    it('keeps the last good definition when the files are refused later', async () => {
      const { definition: adopted } = await syncDefinition(db, { now, projectDir })
      await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).delete()

      const { definition } = await syncDefinition(db, { now, projectDir })

      expect(definition).toEqual(adopted)
    })

    it('hands over the config of the last good definition when the files are refused later', async () => {
      await syncDefinition(db, { now, projectDir })
      await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).delete()

      const { config } = await syncDefinition(db, { now, projectDir })

      expect(config?.stages).toMatchObject([{ agent: agent.id, id: 'doing' }])
    })

    it('hands over the definition it adopted', async () => {
      const { definition } = await syncDefinition(db, { now, projectDir })
      expect(definition?.configFile).toBe(configText)
    })

    it('hands over the config it parsed for that definition', async () => {
      const { config } = await syncDefinition(db, { now, projectDir })
      expect(config?.stages).toMatchObject([{ agent: agent.id, id: 'doing' }])
    })
  })
})
