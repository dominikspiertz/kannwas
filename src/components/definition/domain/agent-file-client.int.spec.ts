import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import type { FilePath } from '../../../shared/utils'
import { resolveInstanceDir } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { isAgentsDirBlocked, readAgentFiles } from './agent-file-client'

describe('agent-file-client', () => {
  let projectDir: FilePath

  const writeAgentFile = (fileName: string, content: string) =>
    Bun.write(`${resolveInstanceDir(projectDir)}/agents/${fileName}`, content)

  beforeEach(() => {
    projectDir = createTempDir()
  })

  afterEach(async () => {
    await destroyTempDir(projectDir)
  })

  describe('readAgentFiles', () => {
    it('returns no files when there is no agents folder', async () => {
      const agentFiles = await readAgentFiles(projectDir)

      expect(agentFiles).toEqual([])
    })

    it('returns the path and text of each markdown file, in file name order', async () => {
      await writeAgentFile('b.md', 'second')
      await writeAgentFile('a.md', 'first')

      const agentFiles = await readAgentFiles(projectDir)

      expect(agentFiles).toEqual([
        {
          fileName: 'a.md',
          path: `${resolveInstanceDir(projectDir)}/agents/a.md`,
          text: 'first',
        },
        {
          fileName: 'b.md',
          path: `${resolveInstanceDir(projectDir)}/agents/b.md`,
          text: 'second',
        },
      ])
    })

    it('skips a file that is not markdown', async () => {
      await writeAgentFile('notes.txt', 'not an agent')

      const agentFiles = await readAgentFiles(projectDir)

      expect(agentFiles).toEqual([])
    })

    it('throws when the agents path is not a folder', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/agents`, '')

      const readFiles = readAgentFiles(projectDir)

      await expect(readFiles).rejects.toThrow(expect.objectContaining({ code: 'ENOTDIR' }))
    })
  })

  describe('isAgentsDirBlocked', () => {
    it('is false when there is no agents folder', async () => {
      const isBlocked = await isAgentsDirBlocked(projectDir)

      expect(isBlocked).toBe(false)
    })

    it('is false when the agents folder exists', async () => {
      await writeAgentFile('a.md', 'first')

      const isBlocked = await isAgentsDirBlocked(projectDir)

      expect(isBlocked).toBe(false)
    })

    it('is true when a file sits in place of the agents folder', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}/agents`, '')

      const isBlocked = await isAgentsDirBlocked(projectDir)

      expect(isBlocked).toBe(true)
    })

    it('throws when the path cannot be read', async () => {
      await Bun.write(`${resolveInstanceDir(projectDir)}`, '')

      const checkAgentsDir = isAgentsDirBlocked(projectDir)

      await expect(checkAgentsDir).rejects.toThrow(expect.objectContaining({ code: 'ENOTDIR' }))
    })
  })
})
