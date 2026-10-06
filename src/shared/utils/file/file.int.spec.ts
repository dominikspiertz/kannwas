import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { writeFileAtomic } from './file'
import type { FileContent, FilePath } from './file.types'

describe('file', () => {
  describe('writeFileAtomic', () => {
    const content: FileContent = 'version: 1\n'

    let dir: FilePath
    let path: FilePath

    const listDir = () => Array.fromAsync(new Bun.Glob('**/*').scan({ cwd: dir, dot: true }))

    beforeEach(async () => {
      dir = await mkdtemp(`${tmpdir()}/kannwas-`)
      path = `${dir}/config.yaml`
    })

    afterEach(async () => {
      await Bun.$`rm -rf ${dir}`
    })

    it('writes the content to the path', async () => {
      await writeFileAtomic(path, content)
      expect(await Bun.file(path).text()).toBe(content)
    })

    it('replaces a file that already exists', async () => {
      await Bun.write(path, 'stale\n')

      await writeFileAtomic(path, content)

      expect(await Bun.file(path).text()).toBe(content)
    })

    it('creates a missing parent directory', async () => {
      const nestedPath = `${dir}/.kannwas/config.yaml`

      await writeFileAtomic(nestedPath, content)

      expect(await Bun.file(nestedPath).text()).toBe(content)
    })

    it('leaves no temporary file behind', async () => {
      await writeFileAtomic(path, content)
      expect(await listDir()).toEqual(['config.yaml'])
    })
  })
})
