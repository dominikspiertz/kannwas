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

    it('prints each command with what it does', async () => {
      Object.assign(Bun, { argv: [...argvPrefix, '--help'] })
      const print = spyOn(console, 'info').mockReturnValueOnce()

      await runCli()

      expect(print.mock.calls[0]?.[0]).toMatchInlineSnapshot(`
        "kannwas

        Usage:
          $ kannwas <command> [options]

        Commands:
          cancel <ticket>  Stop the live run and hold the ticket for a person
          doctor [area]    Check the setup and say how to fix each problem; area: agents, board or project
          down             Stop the daemon
          init             Set up .kannwas/ for the board in this folder
          run <ticket>     Start a stalled or held ticket again
          show <ticket>    Show where a ticket stands, why, and what happens next
          stats [view]     Show what the agents did per stage and agent; view: events or runs
          up               Start the daemon and watch the board

        For more info, run any command with the \`--help\` flag:
          $ kannwas cancel --help
          $ kannwas doctor --help
          $ kannwas down --help
          $ kannwas init --help
          $ kannwas run --help
          $ kannwas show --help
          $ kannwas stats --help
          $ kannwas up --help

        Options:
          -h, --help  Display this message 
          --version   Display version number "
      `)
    })

    it('prints what a command does above its options', async () => {
      Object.assign(Bun, { argv: [...argvPrefix, 'doctor', '--help'] })
      const print = spyOn(console, 'info').mockReturnValueOnce()

      await runCli()

      expect(print.mock.calls[0]?.[0]).toMatchInlineSnapshot(`
        "kannwas

        Usage:
          $ kannwas doctor [area]

        Check the setup and say how to fix each problem; area: agents, board or project

        Options:
          --json      Print the results as JSON 
          -h, --help  Display this message "
      `)
    })
  })
})
