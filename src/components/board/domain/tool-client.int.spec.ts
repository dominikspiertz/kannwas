import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import type { FilePath } from '../../../shared/utils'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { runTool, runToolVersion } from './tool-client'

describe('tool-client', () => {
  describe('runToolVersion', () => {
    it('returns what the executable printed and its exit code', async () => {
      const toolVersionRun = await runToolVersion(process.execPath)

      expect(toolVersionRun).toEqual({
        exitCode: 0,
        hasRun: true,
        stderr: '',
        stdout: `${Bun.version}\n`,
      })
    })
  })

  describe('runTool', () => {
    let projectDir: FilePath

    beforeEach(() => {
      projectDir = createTempDir()
    })

    afterEach(async () => {
      await destroyTempDir(projectDir)
    })

    it('runs the executable in the project directory', async () => {
      const runToolResult = await runTool({
        args: ['-e', 'console.log(process.cwd())'],
        executable: process.execPath,
        projectDir,
      })

      expect(runToolResult).toEqual({
        exitCode: 0,
        hasRun: true,
        stderr: '',
        stdout: await Bun.$`realpath ${projectDir}`.text(),
      })
    })

    it('returns the exit code and the error output of a failing executable', async () => {
      const runToolResult = await runTool({
        args: ['-e', 'process.stderr.write("boom"); process.exit(3)'],
        executable: process.execPath,
      })

      expect(runToolResult).toEqual({ exitCode: 3, hasRun: true, stderr: 'boom', stdout: '' })
    })
  })
})
