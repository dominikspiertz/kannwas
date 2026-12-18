import { beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { log } from '@clack/prompts'
import { createTestDaemon } from '../../data-access/daemon.fixtures'
import * as StopDaemonUseCase from '../../domain/stop-daemon-use-case'
import { StopDaemonState } from '../../domain/stop-daemon-use-case.types'
import { downCommand } from './down-command'

const projectDir = '/project'

describe('down-command', () => {
  beforeEach(() => {
    spyOn(log, 'info').mockReturnValue()
    spyOn(log, 'success').mockReturnValue()
  })

  describe('downCommand', () => {
    it('says no daemon runs when there is none', async () => {
      spyOn(StopDaemonUseCase, 'stopDaemon').mockResolvedValueOnce({
        state: StopDaemonState.NotRunning,
      })

      await downCommand({ projectDir })

      expect(log.info).toHaveBeenNthCalledWith(1, `No daemon runs for ${projectDir}.`)
    })

    it('says the stale lock was removed', async () => {
      spyOn(StopDaemonUseCase, 'stopDaemon').mockResolvedValueOnce({
        daemon: createTestDaemon({ pid: 4242 }),
        state: StopDaemonState.Removed,
      })

      await downCommand({ projectDir })

      expect(log.info).toHaveBeenNthCalledWith(
        1,
        `No daemon runs for ${projectDir}. Removed the lock of pid 4242, which was stale.`
      )
    })

    it('says the daemon stopped', async () => {
      spyOn(StopDaemonUseCase, 'stopDaemon').mockResolvedValueOnce({
        daemon: createTestDaemon({ pid: 4242 }),
        state: StopDaemonState.Stopped,
      })

      await downCommand({ projectDir })

      expect(log.success).toHaveBeenNthCalledWith(
        1,
        `Stopped the daemon of ${projectDir} (pid 4242).`
      )
    })

    it('prints nothing for a state it does not know', async () => {
      spyOn(StopDaemonUseCase, 'stopDaemon').mockResolvedValueOnce({ state: 'unknown' } as never)

      await downCommand({ projectDir })

      expect(log.info).not.toHaveBeenCalled()
    })
  })
})
