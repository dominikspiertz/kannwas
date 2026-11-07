import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { assetsDir, resolveSystemPromptFilePath, systemPromptFileName } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { readSystemPromptFile } from './system-prompt-file-client'

describe('system-prompt-file-client', () => {
  describe('readSystemPromptFile', () => {
    let projectDir: string

    beforeEach(() => {
      projectDir = createTempDir()
    })

    afterEach(async () => {
      await destroyTempDir(projectDir)
    })

    it('reads the system prompt file of the project when it has one', async () => {
      await Bun.write(resolveSystemPromptFilePath(projectDir), 'Our rules.')

      const systemPrompt = await readSystemPromptFile(projectDir)

      expect(systemPrompt).toBe('Our rules.')
    })

    it('reads the system prompt file the binary ships when the project has none', async () => {
      const systemPrompt = await readSystemPromptFile(projectDir)

      expect(systemPrompt).toBe(await Bun.file(`${assetsDir}/${systemPromptFileName}`).text())
    })
  })
})
