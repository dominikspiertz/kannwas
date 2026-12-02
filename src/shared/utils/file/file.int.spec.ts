import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { Glob } from 'bun'
import { createTempDir, destroyTempDir } from '../testing/dir'
import { writeFileAtomic } from './file'
import type { FileContent, FilePath } from './file.types'

describe('file', () => {
  describe('writeFileAtomic', () => {
    const content: FileContent = 'version: 1\n'

    let tempDir: FilePath
    let path: FilePath

    const listTempDirFiles = async () =>
      Array.fromAsync(new Glob('**/*').scan({ cwd: tempDir, dot: true }))

    beforeEach(() => {
      tempDir = createTempDir()
      path = `${tempDir}/config.yaml`
    })

    afterEach(async () => {
      await destroyTempDir(tempDir)
    })

    it('writes the content to the path', async () => {
      await writeFileAtomic(path, content)
      const fileText = await Bun.file(path).text()

      expect(fileText).toBe(content)
    })

    it('replaces a file that already exists', async () => {
      await Bun.write(path, 'stale\n')

      await writeFileAtomic(path, content)
      const fileText = await Bun.file(path).text()

      expect(fileText).toBe(content)
    })

    it('creates a missing parent directory', async () => {
      const nestedPath = `${tempDir}/.kannwas/config.yaml`

      await writeFileAtomic(nestedPath, content)
      const fileText = await Bun.file(nestedPath).text()

      expect(fileText).toBe(content)
    })

    it('leaves no temporary file behind', async () => {
      await writeFileAtomic(path, content)
      const tempDirFiles = await listTempDirFiles()

      expect(tempDirFiles).toEqual(['config.yaml'])
    })
  })
})
