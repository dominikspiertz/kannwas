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
    it('reports both files as missing when .kannwas does not exist', async () => {
      const configFileReads = await readConfigFiles(projectDir)

      expect(configFileReads).toEqual([
        { exists: false, path: `${resolveInstanceDir(projectDir)}/config.yaml` },
        { exists: false, path: `${resolveInstanceDir(projectDir)}/config.yml` },
      ])
    })

    it.each([
      ['config.yaml', 0],
      ['config.yml', 1],
    ])('returns the text of %s', async (name, position) => {
      await writeKannwasFile(name, 'version: 1\n')

      const configFileReads = await readConfigFiles(projectDir)

      expect(configFileReads[position]).toEqual({
        exists: true,
        path: `${resolveInstanceDir(projectDir)}/${name}`,
        text: 'version: 1\n',
      })
    })

    it('returns both files when both exist', async () => {
      await writeKannwasFile('config.yaml', 'a: 1\n')
      await writeKannwasFile('config.yml', 'b: 2\n')

      const configFileReads = await readConfigFiles(projectDir)

      expect(configFileReads.map(({ exists }) => exists)).toEqual([true, true])
    })

    it('reports a directory in place of the file as existing, with an error', async () => {
      await writeKannwasFile('config.yaml/keep', '')

      const [yamlRead] = await readConfigFiles(projectDir)

      expect(yamlRead).toEqual({
        error: expect.any(Error),
        exists: true,
        path: `${resolveInstanceDir(projectDir)}/config.yaml`,
      })
    })
  })
})
