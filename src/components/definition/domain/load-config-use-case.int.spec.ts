import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { YAML } from 'bun'
import type { FilePath } from '../../../shared/utils'
import { resolveInstanceDir } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { InvalidConfigError } from './config.errors'
import { createTestConfig } from './config.fixtures'
import { ConfigState } from './config.types'
import { inspectConfig, loadConfig } from './load-config-use-case'

const testConfig = createTestConfig()
const testConfigText = YAML.stringify(testConfig)

describe('load-config-use-case', () => {
  let projectDir: FilePath

  const writeKannwasFile = (fileName: string, content: string) =>
    Bun.write(`${resolveInstanceDir(projectDir)}/${fileName}`, content)

  beforeEach(() => {
    projectDir = createTempDir()
  })

  afterEach(async () => {
    await destroyTempDir(projectDir)
  })

  describe('inspectConfig', () => {
    it('loads a config file from disk', async () => {
      await writeKannwasFile('config.yaml', testConfigText)

      const { state } = await inspectConfig(projectDir)

      expect(state).toBe(ConfigState.Loaded)
    })

    it('names the config file that does not parse', async () => {
      await writeKannwasFile('config.yml', 'stages: [\n')

      const inspectionResult = await inspectConfig(projectDir)

      expect(inspectionResult).toMatchObject({
        path: `${resolveInstanceDir(projectDir)}/config.yml`,
        state: ConfigState.Invalid,
      })
    })

    it('reports a project without .kannwas as uninitialized', async () => {
      const inspectionResult = await inspectConfig(projectDir)
      expect(inspectionResult).toEqual({ state: ConfigState.Missing })
    })
  })

  describe('loadConfig', () => {
    it('returns the resolved config of a file on disk', async () => {
      await writeKannwasFile('config.yaml', testConfigText)

      const { board } = await loadConfig(projectDir)

      expect(board).toMatchObject(testConfig.board)
    })

    it('throws InvalidConfigError for a broken file on disk', async () => {
      await writeKannwasFile('config.yaml', 'version: 1\n')

      const loadAgain = loadConfig(projectDir)

      await expect(loadAgain).rejects.toThrow(InvalidConfigError)
    })
  })
})
