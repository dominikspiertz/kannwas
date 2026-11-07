import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { assetsDir, resolveSystemFilePath, systemFileName } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { readSystemFile } from './system-file-client'

describe('system-file-client', () => {
  describe('readSystemFile', () => {
    let projectDir: string

    beforeEach(() => {
      projectDir = createTempDir()
    })

    afterEach(async () => {
      await destroyTempDir(projectDir)
    })

    it('reads the system file of the project when it has one', async () => {
      await Bun.write(resolveSystemFilePath(projectDir), 'Our rules.')

      const systemPrompt = await readSystemFile(projectDir)

      expect(systemPrompt).toBe('Our rules.')
    })

    it('reads the system file the binary ships when the project has none', async () => {
      const systemPrompt = await readSystemFile(projectDir)

      expect(systemPrompt).toBe(await Bun.file(`${assetsDir}/${systemFileName}`).text())
    })
  })
})
