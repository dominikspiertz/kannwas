import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { Glob } from 'bun'
import type { FilePath } from '../file'
import { createTempDir, destroyTempDir } from '../testing/dir'
import { assetsDir, findProjectDir, resolveInstanceDir } from './paths'

describe('paths', () => {
  describe('assetsDir', () => {
    it('points at an existing folder', async () => {
      const assetEntries = await Array.fromAsync(new Glob('*').scan({ cwd: assetsDir, dot: true }))
      expect(assetEntries).toBeArray()
    })
  })

  describe('findProjectDir', () => {
    let tempDir: FilePath

    beforeEach(() => {
      tempDir = createTempDir()
    })

    afterEach(async () => {
      await destroyTempDir(tempDir)
    })

    it.each([
      ['the current folder when it is the project', [''], '', ''],
      ['the project two folders up', [''], '/backlog/docs', ''],
      ['the nearest of nested projects', ['', '/inner'], '/inner/docs', '/inner'],
    ])('finds %s', async (_, projectPaths, startPath, projectPath) => {
      const instanceDirs = projectPaths.map(path => resolveInstanceDir(`${tempDir}${path}`))
      await Bun.$`mkdir -p ${instanceDirs} ${tempDir}${startPath}`

      const projectDir = await findProjectDir(`${tempDir}${startPath}`)

      expect(projectDir).toBe(`${tempDir}${projectPath}`)
    })

    it('finds nothing when no folder up to the root is a project', async () => {
      await Bun.$`mkdir -p ${tempDir}/backlog`

      const projectDir = await findProjectDir(`${tempDir}/backlog`)

      expect(projectDir).toBeUndefined()
    })

    it('passes over an instance directory that is a file', async () => {
      await Bun.$`mkdir ${resolveInstanceDir(tempDir)}`
      await Bun.write(resolveInstanceDir(`${tempDir}/inner`), '')

      const projectDir = await findProjectDir(`${tempDir}/inner`)

      expect(projectDir).toBe(tempDir)
    })
  })
})
