import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import type { FilePath } from '../../../shared/utils'
import { resolveInstanceDir } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { readConfigFiles } from './config-file-client'

describe('config-file-client', () => {
  let projectDir: FilePath

  const writeKannwasFile = (fileName: string, content: string) =>
    Bun.write(`${resolveInstanceDir(projectDir)}/${fileName}`, content)

  beforeEach(() => {
    projectDir = createTempDir()
  })

  afterEach(async () => {
    await destroyTempDir(projectDir)
  })

  describe('readConfigFiles', () => {
    it('reads no file when .kannwas does not exist', async () => {
      const configFiles = await readConfigFiles(projectDir)
      expect(configFiles).toEqual([])
    })

    it.each(['config.yaml', 'config.yml'])('returns the text of %s', async name => {
      await writeKannwasFile(name, 'version: 1\n')

      const configFiles = await readConfigFiles(projectDir)

      expect(configFiles).toEqual([
        { path: `${resolveInstanceDir(projectDir)}/${name}`, text: 'version: 1\n' },
      ])
    })

    it('returns both files when both exist', async () => {
      await writeKannwasFile('config.yaml', 'a: 1\n')
      await writeKannwasFile('config.yml', 'b: 2\n')

      const configFiles = await readConfigFiles(projectDir)

      const configFilePaths = configFiles.map(({ path }) => path)

      expect(configFilePaths).toEqual([
        `${resolveInstanceDir(projectDir)}/config.yaml`,
        `${resolveInstanceDir(projectDir)}/config.yml`,
      ])
    })

    it('says why a directory in place of the file cannot be read', async () => {
      await writeKannwasFile('config.yaml/keep', '')

      const [configFile] = await readConfigFiles(projectDir)

      expect(configFile).toEqual({
        message: expect.any(String),
        path: `${resolveInstanceDir(projectDir)}/config.yaml`,
      })
    })
  })
})
