import { describe, expect, it } from 'bun:test'
import { runToolVersion } from './tool-client'

describe('tool-client', () => {
  describe('runToolVersion', () => {
    it('returns what the program printed and its exit code', async () => {
      const toolVersionRun = await runToolVersion(process.execPath)

      expect(toolVersionRun).toEqual({
        exitCode: 0,
        hasRun: true,
        stderr: '',
        stdout: `${Bun.version}\n`,
      })
    })
  })
})
