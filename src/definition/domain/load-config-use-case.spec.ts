import { describe, expect, it, spyOn } from 'bun:test'
import { YAML } from 'bun'
import { resolveInstanceDir } from '../../shared/utils'
import { InvalidConfigError } from './config.errors'
import { createTestConfig } from './config.fixtures'
import { ConfigState } from './config.types'
import * as configFileClient from './config-file-client'
import type { ConfigFileRead } from './config-file-client.types'
import { inspectConfig, loadConfig } from './load-config-use-case'

const projectDir = '/project'
const yamlPath = `${resolveInstanceDir(projectDir)}/config.yaml`
const ymlPath = `${resolveInstanceDir(projectDir)}/config.yml`
const testConfig = createTestConfig()
const configText = YAML.stringify(testConfig)

describe('load-config-use-case', () => {
  describe('inspectConfig', () => {
    it('reads the files of the project it is given', async () => {
      const readConfigFiles = spyOn(configFileClient, 'readConfigFiles').mockResolvedValueOnce([])

      await inspectConfig(projectDir)

      expect(readConfigFiles).toHaveBeenNthCalledWith(1, projectDir)
    })

    it('reports no config when neither file exists', async () => {
      spyOn(configFileClient, 'readConfigFiles').mockResolvedValueOnce([
        { exists: false, path: yamlPath },
        { exists: false, path: ymlPath },
      ])

      const inspectionResult = await inspectConfig(projectDir)

      expect(inspectionResult).toEqual({ state: ConfigState.Uninitialized })
    })

    it('names both files when both exist', async () => {
      spyOn(configFileClient, 'readConfigFiles').mockResolvedValueOnce([
        { exists: true, path: yamlPath, text: configText },
        { exists: true, path: ymlPath, text: configText },
      ])

      const inspectionResult = await inspectConfig(projectDir)

      expect(inspectionResult).toEqual({
        paths: [yamlPath, ymlPath],
        state: ConfigState.Ambiguous,
      })
    })

    it('reports a file that cannot be read, with the reason', async () => {
      spyOn(configFileClient, 'readConfigFiles').mockResolvedValueOnce([
        { error: new Error('permission denied'), exists: true, path: yamlPath },
        { exists: false, path: ymlPath },
      ])

      const inspectionResult = await inspectConfig(projectDir)

      expect(inspectionResult).toEqual({
        message: 'permission denied',
        path: yamlPath,
        state: ConfigState.Unreadable,
      })
    })

    it.each([
      ['config.yaml', yamlPath, ymlPath],
      ['config.yml', ymlPath, yamlPath],
    ])('loads the config from %s', async (_, presentPath, missingPath) => {
      spyOn(configFileClient, 'readConfigFiles').mockResolvedValueOnce([
        { exists: true, path: presentPath, text: configText },
        { exists: false, path: missingPath },
      ])

      const { state } = await inspectConfig(projectDir)

      expect(state).toBe(ConfigState.Loaded)
    })

    it.each([
      ['an empty file', '', ConfigState.Empty],
      ['a newer version', 'version: 99\n', ConfigState.Future],
      ['a file with problems', 'version: 1\n', ConfigState.Invalid],
    ])('hands %s to the parser', async (_, text, expectedState) => {
      spyOn(configFileClient, 'readConfigFiles').mockResolvedValueOnce([
        { exists: true, path: yamlPath, text },
        { exists: false, path: ymlPath },
      ])

      const { state } = await inspectConfig(projectDir)

      expect(state).toBe(expectedState)
    })
  })

  describe('loadConfig', () => {
    it('returns the resolved config', async () => {
      spyOn(configFileClient, 'readConfigFiles').mockResolvedValueOnce([
        { exists: true, path: yamlPath, text: configText },
        { exists: false, path: ymlPath },
      ])

      const { board } = await loadConfig(projectDir)

      expect(board).toMatchObject(testConfig.board)
    })

    it.each<[string, ConfigFileRead[]]>([
      ['no config file', [{ exists: false, path: yamlPath }]],
      [
        'two config files',
        [
          { exists: true, path: yamlPath, text: configText },
          { exists: true, path: ymlPath, text: configText },
        ],
      ],
      ['an unreadable file', [{ error: new Error('denied'), exists: true, path: yamlPath }]],
      ['an empty file', [{ exists: true, path: yamlPath, text: '' }]],
      ['a newer version', [{ exists: true, path: yamlPath, text: 'version: 99\n' }]],
      ['a file with problems', [{ exists: true, path: yamlPath, text: 'version: 1\n' }]],
    ])('throws InvalidConfigError for %s', async (_, configFileReads) => {
      spyOn(configFileClient, 'readConfigFiles').mockResolvedValueOnce(configFileReads)

      const loadAgain = loadConfig(projectDir)

      await expect(loadAgain).rejects.toThrow(InvalidConfigError)
    })

    it('keeps the config state on the error it throws', async () => {
      spyOn(configFileClient, 'readConfigFiles').mockResolvedValueOnce([])

      const loadAgain = loadConfig(projectDir)

      await expect(loadAgain).rejects.toMatchObject({
        unusableConfig: { state: ConfigState.Uninitialized },
      })
    })
  })
})
