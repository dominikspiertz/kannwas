import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { assetsDir, resolveSystemPromptFilePath, systemPromptFileName } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { readSystemPromptFiles } from './system-prompt-file-client'

describe('system-prompt-file-client', () => {
  describe('readSystemPromptFiles', () => {
    let projectDir: string

    beforeEach(() => {
      projectDir = createTempDir()
    })

    afterEach(async () => {
      await destroyTempDir(projectDir)
    })

    it('reads the system prompt file of the project when it has one', async () => {
      await Bun.write(resolveSystemPromptFilePath(projectDir), 'Our rules.')

      const { projectRules } = await readSystemPromptFiles(projectDir)

      expect(projectRules).toBe('Our rules.')
    })

    it('reads no project rules when the project has no system prompt file', async () => {
      const { projectRules } = await readSystemPromptFiles(projectDir)
      expect(projectRules).toBe('')
    })

    it('reads the system prompt file the binary ships', async () => {
      const { shippedRules } = await readSystemPromptFiles(projectDir)
      expect(shippedRules).toBe(await Bun.file(`${assetsDir}/${systemPromptFileName}`).text())
    })
  })
})
