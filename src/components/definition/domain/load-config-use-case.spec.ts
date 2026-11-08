import { describe, expect, it, spyOn } from 'bun:test'
import { YAML } from 'bun'
import { resolveInstanceDir } from '../../../shared/utils'
import { InvalidConfigError } from './config.errors'
import { createTestConfig } from './config.fixtures'
import { ConfigState } from './config.types'
import * as ConfigFileClient from './config-file-client'
import type { ConfigFile } from './config-file-client.types'
import { inspectConfig, loadConfig } from './load-config-use-case'

const projectDir = '/project'
const yamlPath = `${resolveInstanceDir(projectDir)}/config.yaml`
const ymlPath = `${resolveInstanceDir(projectDir)}/config.yml`
const testConfig = createTestConfig()
const configText = YAML.stringify(testConfig)

describe('load-config-use-case', () => {
  describe('inspectConfig', () => {
    it('reads the files of the project it is given', async () => {
      const readConfigFiles = spyOn(ConfigFileClient, 'readConfigFiles').mockResolvedValueOnce([])

      await inspectConfig(projectDir)

      expect(readConfigFiles).toHaveBeenNthCalledWith(1, projectDir)
    })

    it('reports no config when neither file exists', async () => {
      spyOn(ConfigFileClient, 'readConfigFiles').mockResolvedValueOnce([])

      const inspectionResult = await inspectConfig(projectDir)

      expect(inspectionResult).toEqual({ state: ConfigState.Missing })
    })

    it('names both files when both exist', async () => {
      spyOn(ConfigFileClient, 'readConfigFiles').mockResolvedValueOnce([
        { path: yamlPath, text: configText },
        { path: ymlPath, text: configText },
      ])

      const inspectionResult = await inspectConfig(projectDir)

      expect(inspectionResult).toEqual({
        paths: [yamlPath, ymlPath],
        state: ConfigState.Ambiguous,
      })
    })

    it('reports a file that cannot be read, with the reason', async () => {
      spyOn(ConfigFileClient, 'readConfigFiles').mockResolvedValueOnce([
        { message: 'permission denied', path: yamlPath },
      ])

      const inspectionResult = await inspectConfig(projectDir)

      expect(inspectionResult).toEqual({
        message: 'permission denied',
        path: yamlPath,
        state: ConfigState.Unreadable,
      })
    })

    it.each([
      ['config.yaml', yamlPath],
      ['config.yml', ymlPath],
    ])('loads the config from %s', async (_, presentPath) => {
      spyOn(ConfigFileClient, 'readConfigFiles').mockResolvedValueOnce([
        { path: presentPath, text: configText },
      ])

      const { state } = await inspectConfig(projectDir)

      expect(state).toBe(ConfigState.Loaded)
    })

    it.each([
      ['an empty file', '', ConfigState.Empty],
      ['a newer version', 'version: 99\n', ConfigState.Future],
      ['a file with problems', 'version: 1\n', ConfigState.Invalid],
    ])('hands %s to the parser', async (_, text, expectedState) => {
      spyOn(ConfigFileClient, 'readConfigFiles').mockResolvedValueOnce([{ path: yamlPath, text }])

      const { state } = await inspectConfig(projectDir)

      expect(state).toBe(expectedState)
    })
  })

  describe('loadConfig', () => {
    it('returns the resolved config', async () => {
      spyOn(ConfigFileClient, 'readConfigFiles').mockResolvedValueOnce([
        { path: yamlPath, text: configText },
      ])

      const { board } = await loadConfig(projectDir)

      expect(board).toMatchObject(testConfig.board)
    })

    it.each<[string, ConfigFile[]]>([
      ['no config file', []],
      [
        'two config files',
        [
          { path: yamlPath, text: configText },
          { path: ymlPath, text: configText },
        ],
      ],
      ['an unreadable file', [{ message: 'denied', path: yamlPath }]],
      ['an empty file', [{ path: yamlPath, text: '' }]],
      ['a newer version', [{ path: yamlPath, text: 'version: 99\n' }]],
      ['a file with problems', [{ path: yamlPath, text: 'version: 1\n' }]],
    ])('throws InvalidConfigError for %s', async (_, configFiles) => {
      spyOn(ConfigFileClient, 'readConfigFiles').mockResolvedValueOnce(configFiles)

      const loadAgain = loadConfig(projectDir)

      await expect(loadAgain).rejects.toThrow(InvalidConfigError)
    })

    it('keeps the config state on the error it throws', async () => {
      spyOn(ConfigFileClient, 'readConfigFiles').mockResolvedValueOnce([])

      const loadAgain = loadConfig(projectDir)

      await expect(loadAgain).rejects.toMatchObject({
        unusableConfig: { state: ConfigState.Missing },
      })
    })
  })
})
