import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { ConfigState, parseConfig } from '../../../definition'
import { createTestConfig } from '../../../definition/domain/config-schema.fixtures'
import type { FilePath } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { writeInstance } from './instance'

describe('instance', () => {
  describe('writeInstance', () => {
    const { board, stages } = createTestConfig()

    let root: FilePath

    const listFiles = () =>
      Array.fromAsync(new Bun.Glob('**/*').scan({ cwd: root, dot: true })).then(files =>
        files.sort()
      )

    beforeEach(() => {
      root = createTempDir()
    })

    afterEach(async () => {
      await destroyTempDir(root)
    })

    it('writes the schema, the gitignore and the config, config last', async () => {
      const { written } = await writeInstance({ board, root, stages })

      expect(written).toEqual([
        `${root}/.kannwas/schema/kannwas.schema.json`,
        `${root}/.kannwas/.gitignore`,
        `${root}/.kannwas/config.yaml`,
      ])
    })

    it('writes a config that loads with no issues', async () => {
      await writeInstance({ board, root, stages })

      const result = parseConfig(await Bun.file(`${root}/.kannwas/config.yaml`).text())

      expect(result).toMatchObject({ config: { board, stages }, state: ConfigState.Loaded })
    })

    it('leaves no temporary file behind', async () => {
      await writeInstance({ board, root, stages })

      expect(await listFiles()).toEqual([
        '.kannwas/.gitignore',
        '.kannwas/config.yaml',
        '.kannwas/schema/kannwas.schema.json',
      ])
    })

    it('leaves a file that already exists alone and reports it', async () => {
      const gitignorePath = `${root}/.kannwas/.gitignore`
      await Bun.write(gitignorePath, 'mine\n')

      const { written, skipped } = await writeInstance({ board, root, stages })

      expect(await Bun.file(gitignorePath).text()).toBe('mine\n')
      expect(skipped).toEqual([gitignorePath])
      expect(written).toHaveLength(2)
    })

    it('completes an interrupted run on the second call', async () => {
      await Bun.write(`${root}/.kannwas/schema/kannwas.schema.json`, '{}\n')

      const { written } = await writeInstance({ board, root, stages })

      expect(written).toEqual([`${root}/.kannwas/.gitignore`, `${root}/.kannwas/config.yaml`])
    })
  })
})
