import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { assetsDir, promptFileName, resolveProjectPromptFilePath } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { readPromptFiles } from './prompt-file-client'

describe('prompt-file-client', () => {
  describe('readPromptFiles', () => {
    let projectDir: string

    beforeEach(() => {
      projectDir = createTempDir()
    })

    afterEach(async () => {
      await destroyTempDir(projectDir)
    })

    it('reads the trimmed prompt file of the project when it has one', async () => {
      await Bun.write(resolveProjectPromptFilePath(projectDir), 'Our rules.\n')

      const { projectPrompt } = await readPromptFiles(projectDir)

      expect(projectPrompt).toBe('Our rules.')
    })

    it('reads an empty project prompt when the project has no prompt file', async () => {
      const { projectPrompt } = await readPromptFiles(projectDir)
      expect(projectPrompt).toBe('')
    })

    it('reads the trimmed system prompt the binary ships', async () => {
      const { systemPrompt } = await readPromptFiles(projectDir)

      expect(systemPrompt).toBe((await Bun.file(`${assetsDir}/${promptFileName}`).text()).trim())
    })
  })
})
