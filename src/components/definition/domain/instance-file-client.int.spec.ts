import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { Glob } from 'bun'
import type { FilePath } from '../../../shared/utils'
import { resolveInstanceDir } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { createTestConfig } from './config.fixtures'
import { ConfigState } from './config.types'
import { renderConfigFile } from './config-file-service'
import {
  findCreatedInstanceEntries,
  listInstanceEntries,
  listInstanceFiles,
  removeInstanceEntries,
  removeInstanceFiles,
  writeInstanceFiles,
} from './instance-file-client'
import { parseConfig } from './parse-config-service'

describe('instance-file-client', () => {
  describe('writeInstanceFiles', () => {
    const { board, harnesses, stages } = createTestConfig()
    const configText = renderConfigFile({ board, harnesses, stages })

    let projectDir: FilePath

    const listProjectFiles = async () => {
      const projectFiles = await Array.fromAsync(
        new Glob('**/*').scan({ cwd: projectDir, dot: true })
      )

      return projectFiles.sort()
    }

    beforeEach(() => {
      projectDir = createTempDir()
    })

    afterEach(async () => {
      await destroyTempDir(projectDir)
    })

    it('writes the schema, the gitignore and the config, config last', async () => {
      const { written } = await writeInstanceFiles({ configText, projectDir })

      expect(written).toEqual([
        `${resolveInstanceDir(projectDir)}/schema/kannwas.schema.json`,
        `${resolveInstanceDir(projectDir)}/.gitignore`,
        `${resolveInstanceDir(projectDir)}/config.yaml`,
      ])
    })

    it('writes a config that loads with no issues', async () => {
      await writeInstanceFiles({ configText, projectDir })

      const result = parseConfig(
        await Bun.file(`${resolveInstanceDir(projectDir)}/config.yaml`).text()
      )

      expect(result).toMatchObject({ config: { board, stages }, state: ConfigState.Loaded })
    })

    it('leaves no temporary file behind', async () => {
      await writeInstanceFiles({ configText, projectDir })

      const projectFiles = await listProjectFiles()

      expect(projectFiles).toEqual([
        '.kannwas/.gitignore',
        '.kannwas/config.yaml',
        '.kannwas/schema/kannwas.schema.json',
      ])
    })

    it('leaves a file that already exists alone', async () => {
      const gitignorePath = `${resolveInstanceDir(projectDir)}/.gitignore`
      await Bun.write(gitignorePath, 'mine\n')

      await writeInstanceFiles({ configText, projectDir })

      const gitignoreText = await Bun.file(gitignorePath).text()

      expect(gitignoreText).toBe('mine\n')
    })

    it('reports a file that already exists as skipped', async () => {
      const gitignorePath = `${resolveInstanceDir(projectDir)}/.gitignore`
      await Bun.write(gitignorePath, 'mine\n')

      const { skipped } = await writeInstanceFiles({ configText, projectDir })

      expect(skipped).toEqual([gitignorePath])
    })

    it('reports the other files as written', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/.gitignore`, 'mine\n')

      const { written } = await writeInstanceFiles({ configText, projectDir })

      expect(written).toEqual([
        `${resolveInstanceDir(projectDir)}/schema/kannwas.schema.json`,
        `${resolveInstanceDir(projectDir)}/config.yaml`,
      ])
    })

    it('removes the files it already wrote when a later file cannot be written', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/.gitignore/keep`, '')

      await Promise.allSettled([writeInstanceFiles({ configText, projectDir })])

      const hasSchemaFile = await Bun.file(
        `${resolveInstanceDir(projectDir)}/schema/kannwas.schema.json`
      ).exists()

      expect(hasSchemaFile).toBe(false)
    })

    it('throws the error of the file that could not be written', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/.gitignore/keep`, '')

      const writeAgain = writeInstanceFiles({ configText, projectDir })

      await expect(writeAgain).rejects.toThrow('EISDIR')
    })

    it('completes an interrupted run on the second call', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/schema/kannwas.schema.json`, '{}\n')

      const { written } = await writeInstanceFiles({ configText, projectDir })

      expect(written).toEqual([
        `${resolveInstanceDir(projectDir)}/.gitignore`,
        `${resolveInstanceDir(projectDir)}/config.yaml`,
      ])
    })
  })

  describe('listInstanceFiles', () => {
    let projectDir: FilePath

    beforeEach(() => {
      projectDir = createTempDir()
    })

    afterEach(async () => {
      await destroyTempDir(projectDir)
    })

    it('lists nothing when the instance directory does not exist', async () => {
      const instanceFiles = await listInstanceFiles(projectDir)
      expect(instanceFiles).toEqual([])
    })

    it('lists the files in the instance directory, hidden ones and nested ones too', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/.gitignore`, '')
      await Bun.write(`${resolveInstanceDir(projectDir)}/schema/kannwas.schema.json`, '')

      const instanceFiles = await listInstanceFiles(projectDir)
      const sortedInstanceFiles = instanceFiles.sort()

      expect(sortedInstanceFiles).toEqual(['.gitignore', 'schema/kannwas.schema.json'])
    })

    it('rethrows an error that is not a missing directory', async () => {
      await Bun.write(resolveInstanceDir(projectDir), '')

      const listFiles = listInstanceFiles(projectDir)

      await expect(listFiles).rejects.toThrow(expect.objectContaining({ code: 'ENOTDIR' }))
    })
  })

  describe('removeInstanceFiles', () => {
    let projectDir: FilePath

    beforeEach(() => {
      projectDir = createTempDir()
    })

    afterEach(async () => {
      await destroyTempDir(projectDir)
    })

    it('removes the files it is given, and ignores one that is already gone', async () => {
      const keptPath = `${resolveInstanceDir(projectDir)}/kept`
      const removedPath = `${resolveInstanceDir(projectDir)}/removed`
      await Bun.write(keptPath, '')
      await Bun.write(removedPath, '')

      await removeInstanceFiles([removedPath, `${resolveInstanceDir(projectDir)}/gone`])

      const hasRemovedFile = await Bun.file(removedPath).exists()

      expect(hasRemovedFile).toBe(false)
    })

    it('leaves the other files alone', async () => {
      const keptPath = `${resolveInstanceDir(projectDir)}/kept`
      await Bun.write(keptPath, '')

      await removeInstanceFiles([`${resolveInstanceDir(projectDir)}/gone`])

      const hasKeptFile = await Bun.file(keptPath).exists()

      expect(hasKeptFile).toBe(true)
    })
  })

  describe('listInstanceEntries', () => {
    let projectDir: FilePath

    beforeEach(() => {
      projectDir = createTempDir()
    })

    afterEach(async () => {
      await destroyTempDir(projectDir)
    })

    it('lists nothing when the instance directory does not exist', async () => {
      const instanceEntries = await listInstanceEntries(projectDir)
      expect(instanceEntries).toBeUndefined()
    })

    it('lists the files, folders and links directly in the instance directory', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/schema/kannwas.schema.json`, '')
      await Bun.write(`${resolveInstanceDir(projectDir)}/.gitignore`, '')
      await Bun.$`ln -s missing/project.db ${resolveInstanceDir(projectDir)}/project.db`

      const instanceEntries = await listInstanceEntries(projectDir)
      const sortedInstanceEntries = instanceEntries?.sort()

      expect(sortedInstanceEntries).toEqual(['.gitignore', 'project.db', 'schema'])
    })
  })

  describe('findCreatedInstanceEntries', () => {
    let projectDir: FilePath

    beforeEach(() => {
      projectDir = createTempDir()
    })

    afterEach(async () => {
      await destroyTempDir(projectDir)
    })

    it('names the instance directory alone when it did not exist before', async () => {
      const configPath = `${resolveInstanceDir(projectDir)}/config.yaml`
      await Bun.write(configPath, '')

      const createdEntries = await findCreatedInstanceEntries({ projectDir, written: [configPath] })

      expect(createdEntries).toEqual([resolveInstanceDir(projectDir)])
    })

    it('names the written files, the last first, then the other new entries', async () => {
      const instanceDir = resolveInstanceDir(projectDir)
      const written = [
        `${instanceDir}/schema/kannwas.schema.json`,
        `${instanceDir}/.gitignore`,
        `${instanceDir}/config.yaml`,
      ]
      await Bun.write(`${instanceDir}/notes.txt`, '')
      await Bun.write(`${instanceDir}/project.db`, '')

      for (const path of written) {
        await Bun.write(path, '')
      }

      const createdEntries = await findCreatedInstanceEntries({
        instanceEntries: ['notes.txt', 'schema'],
        projectDir,
        written,
      })

      expect(createdEntries).toEqual([...written.toReversed(), `${instanceDir}/project.db`])
    })

    it('names a new folder in place of the files written into it', async () => {
      const instanceDir = resolveInstanceDir(projectDir)
      const schemaPath = `${instanceDir}/schema/kannwas.schema.json`
      await Bun.write(schemaPath, '')

      const createdEntries = await findCreatedInstanceEntries({
        instanceEntries: [],
        projectDir,
        written: [schemaPath],
      })

      expect(createdEntries).toEqual([`${instanceDir}/schema`])
    })

    it('names a folder that was created for a file that could not be written', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/notes.txt`, '')
      await Bun.$`mkdir ${resolveInstanceDir(projectDir)}/schema`

      const createdEntries = await findCreatedInstanceEntries({
        instanceEntries: ['notes.txt'],
        projectDir,
        written: [],
      })

      expect(createdEntries).toEqual([`${resolveInstanceDir(projectDir)}/schema`])
    })
  })

  describe('removeInstanceEntries', () => {
    let projectDir: FilePath

    beforeEach(() => {
      projectDir = createTempDir()
    })

    afterEach(async () => {
      await destroyTempDir(projectDir)
    })

    it('removes the entries it is given, folders with what they hold', async () => {
      const instanceDir = resolveInstanceDir(projectDir)
      await Bun.write(`${instanceDir}/notes.txt`, '')
      await Bun.write(`${instanceDir}/config.yaml`, '')
      await Bun.write(`${instanceDir}/schema/kannwas.schema.json`, '')

      await removeInstanceEntries([`${instanceDir}/config.yaml`, `${instanceDir}/schema`])

      const instanceEntries = await listInstanceEntries(projectDir)

      expect(instanceEntries).toEqual(['notes.txt'])
    })

    it('ignores an entry that is already gone', async () => {
      const removeGoneEntry = removeInstanceEntries([`${resolveInstanceDir(projectDir)}/gone`])
      await expect(removeGoneEntry).resolves.toBeUndefined()
    })
  })
})
