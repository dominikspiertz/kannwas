import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { Glob } from 'bun'
import type { FilePath } from '../../shared/utils'
import { resolveInstanceDir } from '../../shared/utils'
import { createTempDir, destroyTempDir } from '../../shared/utils/testing/dir'
import { createTestConfig } from './config.fixtures'
import { ConfigState } from './config.types'
import { renderConfigFile } from './config-file-service'
import { listInstanceFiles, writeInstanceFiles } from './instance-file-client'
import { parseConfig } from './parse-config-service'

describe('instance-file-client', () => {
  describe('writeInstanceFiles', () => {
    const { board, stages } = createTestConfig()
    const configText = renderConfigFile({ board, stages })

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

      expect(await listProjectFiles()).toEqual([
        '.kannwas/.gitignore',
        '.kannwas/config.yaml',
        '.kannwas/schema/kannwas.schema.json',
      ])
    })

    it('leaves a file that already exists alone', async () => {
      const gitignorePath = `${resolveInstanceDir(projectDir)}/.gitignore`
      await Bun.write(gitignorePath, 'mine\n')

      await writeInstanceFiles({ configText, projectDir })

      expect(await Bun.file(gitignorePath).text()).toBe('mine\n')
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

      expect(instanceFiles.sort()).toEqual(['.gitignore', 'schema/kannwas.schema.json'])
    })
  })
})
