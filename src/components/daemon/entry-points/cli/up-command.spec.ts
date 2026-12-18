import { beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { log } from '@clack/prompts'
import { createTestDaemon } from '../../data-access/daemon.fixtures'
import * as RunDaemonUseCase from '../../domain/run-daemon-use-case'
import { RunDaemonState } from '../../domain/run-daemon-use-case.types'
import { upCommand } from './up-command'

const projectDir = '/project'

describe('up-command', () => {
  beforeEach(() => {
    spyOn(log, 'info').mockReturnValue()
    spyOn(log, 'success').mockReturnValue()
  })

  describe('upCommand', () => {
    it('says the daemon stopped watching the board', async () => {
      spyOn(RunDaemonUseCase, 'runDaemon').mockResolvedValueOnce({ state: RunDaemonState.Stopped })

      await upCommand({ projectDir })

      expect(log.success).toHaveBeenNthCalledWith(1, `Stopped watching the board of ${projectDir}.`)
    })

    it('says which daemon already runs', async () => {
      const startedAt = Date.UTC(2026, 11, 18, 10)
      const lastHeartbeat = Date.UTC(2026, 11, 18, 11)
      spyOn(RunDaemonUseCase, 'runDaemon').mockResolvedValueOnce({
        daemon: createTestDaemon({ lastHeartbeat, pid: 4242, startedAt }),
        state: RunDaemonState.AlreadyRunning,
      })

      await upCommand({ projectDir })

      expect(log.info).toHaveBeenNthCalledWith(
        1,
        `Already running for ${projectDir}: pid 4242, started 2026-12-18T10:00:00.000Z, last tick 2026-12-18T11:00:00.000Z.`
      )
    })

    it('shows each notice of the daemon at its level', async () => {
      spyOn(RunDaemonUseCase, 'runDaemon').mockImplementationOnce(async ({ onNotice }) => {
        onNotice({ level: 'info', message: 'ready' })

        return await Promise.resolve({ state: RunDaemonState.Stopped })
      })

      await upCommand({ projectDir })

      expect(log.info).toHaveBeenNthCalledWith(1, 'ready')
    })

    it('aborts the daemon on SIGINT and says so', async () => {
      let wasAborted = false
      spyOn(RunDaemonUseCase, 'runDaemon').mockImplementationOnce(async ({ signal }) => {
        process.emit('SIGINT', 'SIGINT')
        wasAborted = signal.aborted

        return await Promise.resolve({ state: RunDaemonState.Stopped })
      })

      await upCommand({ projectDir })

      expect(wasAborted).toBe(true)
    })

    it('says it received the signal', async () => {
      spyOn(RunDaemonUseCase, 'runDaemon').mockImplementationOnce(async () => {
        process.emit('SIGTERM', 'SIGTERM')

        return await Promise.resolve({ state: RunDaemonState.Stopped })
      })

      await upCommand({ projectDir })

      expect(log.info).toHaveBeenNthCalledWith(
        1,
        'Received SIGTERM. Finishing the current tick, then stopping.'
      )
    })
  })
})
