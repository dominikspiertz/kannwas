import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { createTempDir, destroyTempDir } from '../../../shared/utils/testing/dir'
import { findExecutables } from './executable-client'
import { ExecutableState } from './executable-client.types'
import { createTestHarness } from './harness.fixtures'
import { HarnessId } from './harness.types'

// A name no machine has on its PATH, and one every machine has.
const missingExecutable = 'kannwas-spec-missing-executable'
const executableOnPath = 'sh'

describe('executable-client', () => {
  describe('findExecutables', () => {
    let projectDir: string

    const harness = createTestHarness({
      drivenExecutable: executableOnPath,
      id: HarnessId.ClaudeCode,
    })

    const findWithBinary = (binary: string) =>
      findExecutables({
        harness,
        options: { binary },
        projectDir,
      })

    beforeEach(async () => {
      projectDir = createTempDir()
      await Bun.write(`${projectDir}/tools/claude`, '#!/bin/sh\n')
      await Bun.write(`${projectDir}/tools/plain`, 'not an executable\n')
      await Bun.$`chmod +x ${projectDir}/tools/claude`
      await Bun.$`mkdir ${projectDir}/tools/folder`
      await Bun.$`ln -s tools/claude ${projectDir}/kannwas-link`
      await Bun.$`ln -s nowhere ${projectDir}/dangling`
    })

    afterEach(async () => {
      await destroyTempDir(projectDir)
    })

    it('finds a harness that drives no executable by its command alone', () => {
      const result = findExecutables({
        harness: createTestHarness(),
        projectDir,
      })

      expect(result).toEqual({ state: ExecutableState.Found })
    })

    it('names the command when it is not on the PATH', () => {
      const result = findExecutables({
        harness: createTestHarness({ command: missingExecutable }),
        projectDir,
      })

      expect(result).toEqual({
        executable: missingExecutable,
        state: ExecutableState.CommandMissing,
      })
    })

    it('finds the executable on the PATH for a harness with no binary', () => {
      const result = findExecutables({
        harness,
        projectDir,
      })

      expect(result).toEqual({
        drivenExecutablePath: `${Bun.which(executableOnPath)}`,
        state: ExecutableState.Found,
      })
    })

    it('names the executable for a harness with no binary when it is not on the PATH', () => {
      const result = findExecutables({
        harness: createTestHarness({ drivenExecutable: missingExecutable }),
        projectDir,
      })

      expect(result).toEqual({
        executable: missingExecutable,
        state: ExecutableState.DrivenExecutableMissing,
      })
    })

    it.each([
      ['a path from the project folder', 'tools/claude', 'tools/claude'],
      ['a path that starts with a dot', './tools/claude', 'tools/claude'],
      ['a link to an executable file', './kannwas-link', 'kannwas-link'],
    ])('finds the executable at %s', (_, binary, pathInProject) => {
      const result = findWithBinary(binary)

      expect(result).toEqual({
        drivenExecutablePath: `${projectDir}/${pathInProject}`,
        state: ExecutableState.Found,
      })
    })

    it('finds the executable at an absolute path', () => {
      const result = findWithBinary(`${projectDir}/tools/claude`)

      expect(result).toEqual({
        drivenExecutablePath: `${projectDir}/tools/claude`,
        state: ExecutableState.Found,
      })
    })

    it('looks a binary without a slash up on the PATH', () => {
      const result = findWithBinary(executableOnPath)

      expect(result).toEqual({
        drivenExecutablePath: `${Bun.which(executableOnPath)}`,
        state: ExecutableState.Found,
      })
    })

    it.each([
      ['a path where nothing is', 'tools/nothing'],
      ['a file that is not executable', 'tools/plain'],
      ['a folder', 'tools/folder'],
      ['a link that leads nowhere', './dangling'],
      ['a name without a slash that only the project folder holds', 'kannwas-link'],
      ['a path that starts with a tilde', '~/tools/claude'],
    ])('names the executable and the binary for %s', (_, binary) => {
      const result = findWithBinary(binary)

      expect(result).toEqual({
        binary,
        executable: executableOnPath,
        state: ExecutableState.DrivenExecutableMissing,
      })
    })
  })
})
