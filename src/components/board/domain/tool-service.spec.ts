import { describe, expect, it } from 'bun:test'
import { createTestTool } from './board.fixtures'
import { BoardToolState } from './inspect-board-tool-use-case.types'
import type { RanTool } from './tool-client.types'
import { isVersionAtLeast, judgeVersionRun, parseToolVersion } from './tool-service'

describe('tool-service', () => {
  describe('parseToolVersion', () => {
    it.each([
      ['a bare version', '1.53.0\n', '1.53.0'],
      ['a v prefix', 'v1.53.0', '1.53.0'],
    ])('reads %s', (_, output, expectedVersion) => {
      const { data: version } = parseToolVersion(output)
      expect(version).toBe(expectedVersion)
    })

    it.each([
      ['a sentence', 'backlog version 1.53.0'],
      ['two numbers', '1.53'],
      ['an empty output', ''],
    ])('refuses %s', (_, output) => {
      const { success: isVersionReadable } = parseToolVersion(output)
      expect(isVersionReadable).toBe(false)
    })
  })

  describe('isVersionAtLeast', () => {
    it.each([
      ['the same version', '1.48.0', true],
      ['a newer minor', '1.53.0', true],
      ['an older minor', '1.9.0', false],
      ['an older major', '0.99.0', false],
    ])('compares %s numerically', (_, version, expectedResult) => {
      const isSupported = isVersionAtLeast(version, '1.48.0')
      expect(isSupported).toBe(expectedResult)
    })
  })

  describe('judgeVersionRun', () => {
    const tool = createTestTool({ minimumVersion: '1.48.0' })
    const toolPath = '/usr/bin/tool'
    const failureExitCode = 3

    it('judges a current version ready', () => {
      const ranToolVersion: RanTool = {
        exitCode: 0,
        hasRun: true,
        stderr: '',
        stdout: '1.53.0\n',
      }

      const result = judgeVersionRun(tool, toolPath, ranToolVersion)

      expect(result).toEqual({ path: toolPath, state: BoardToolState.Ready, version: '1.53.0' })
    })

    it('judges an older version too old and names it', () => {
      const ranToolVersion: RanTool = {
        exitCode: 0,
        hasRun: true,
        stderr: '',
        stdout: '1.9.0\n',
      }

      const result = judgeVersionRun(tool, toolPath, ranToolVersion)

      expect(result).toEqual({ state: BoardToolState.TooOld, version: '1.9.0' })
    })

    it('judges a failing exit broken and passes on what the tool said', () => {
      const ranToolVersion: RanTool = {
        exitCode: failureExitCode,
        hasRun: true,
        stderr: 'cannot start',
        stdout: '',
      }

      const result = judgeVersionRun(tool, toolPath, ranToolVersion)

      expect(result).toEqual({
        message: '"--version" exited with code 3: cannot start',
        state: BoardToolState.Broken,
      })
    })

    it('judges a failing exit without output broken and says there was none', () => {
      const ranToolVersion: RanTool = {
        exitCode: failureExitCode,
        hasRun: true,
        stderr: '',
        stdout: '',
      }

      const result = judgeVersionRun(tool, toolPath, ranToolVersion)

      expect(result).toEqual({
        message: '"--version" exited with code 3: no output',
        state: BoardToolState.Broken,
      })
    })

    it('judges a failing exit broken without the line break the tool ended with', () => {
      const ranToolVersion: RanTool = {
        exitCode: failureExitCode,
        hasRun: true,
        stderr: 'cannot start\n',
        stdout: '',
      }

      const result = judgeVersionRun(tool, toolPath, ranToolVersion)

      expect(result).toEqual({
        message: '"--version" exited with code 3: cannot start',
        state: BoardToolState.Broken,
      })
    })

    it('judges output that is not a version broken without the line break it ended with', () => {
      const ranToolVersion: RanTool = {
        exitCode: 0,
        hasRun: true,
        stderr: '',
        stdout: 'hello there\n',
      }

      const result = judgeVersionRun(tool, toolPath, ranToolVersion)

      expect(result).toEqual({
        message: '"--version" printed "hello there" instead of a version number',
        state: BoardToolState.Broken,
      })
    })

    it('judges output that is not a version broken and echoes it in full', () => {
      const ranToolVersion: RanTool = {
        exitCode: 0,
        hasRun: true,
        stderr: '',
        stdout: 'hello there',
      }

      const result = judgeVersionRun(tool, toolPath, ranToolVersion)

      expect(result).toEqual({
        message: '"--version" printed "hello there" instead of a version number',
        state: BoardToolState.Broken,
      })
    })
  })
})
