import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import * as Daemon from '../components/daemon'
import * as Definition from '../components/definition'
import type { FilePath } from '../shared/utils'
import { resolveInstanceDir } from '../shared/utils'
import { freezeClock, restoreClock } from '../shared/utils/testing/clock'
import { createTempDir, destroyTempDir } from '../shared/utils/testing/dir'
import { runCli } from './cli'

const argvPrefix = ['bun', 'kannwas']

describe('cli', () => {
  describe('runCli', () => {
    const givenArgv = Bun.argv

    let tempDir: FilePath
    let currentDir: FilePath
    let now: number

    beforeEach(async () => {
      tempDir = createTempDir()
      currentDir = `${tempDir}/backlog/docs`
      now = freezeClock()
      await Bun.$`mkdir -p ${currentDir}`
      spyOn(process, 'cwd').mockReturnValue(currentDir)
      spyOn(Definition, 'initCommand').mockResolvedValue(undefined)
      spyOn(Daemon, 'downCommand').mockResolvedValue(undefined)
    })

    afterEach(async () => {
      Object.assign(Bun, { argv: givenArgv })
      restoreClock()
      await destroyTempDir(tempDir)
    })

    it('runs init in the current folder, also below a project', async () => {
      await Bun.$`mkdir ${resolveInstanceDir(tempDir)}`
      Object.assign(Bun, { argv: [...argvPrefix, 'init'] })

      await runCli()

      expect(Definition.initCommand).toHaveBeenNthCalledWith(1, { now, projectDir: currentDir })
    })

    it('runs any other command in the nearest project above the current folder', async () => {
      await Bun.$`mkdir ${resolveInstanceDir(tempDir)}`
      Object.assign(Bun, { argv: [...argvPrefix, 'down'] })

      await runCli()

      expect(Daemon.downCommand).toHaveBeenNthCalledWith(1, { projectDir: tempDir })
    })

    it('runs any other command in the current folder when no folder up to the root is a project', async () => {
      Object.assign(Bun, { argv: [...argvPrefix, 'down'] })

      await runCli()

      expect(Daemon.downCommand).toHaveBeenNthCalledWith(1, { projectDir: currentDir })
    })
  })
})
