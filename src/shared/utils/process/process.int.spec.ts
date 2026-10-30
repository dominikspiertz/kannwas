import { describe, expect, it, spyOn } from 'bun:test'
import { isProcessAlive, terminateProcess } from './process'

describe('process', () => {
  const foreignProcess = Object.assign(new Error('operation not permitted'), { code: 'EPERM' })
  const missingProcess = Object.assign(new Error('no such process'), { code: 'ESRCH' })

  const startEndedProcess = async () => {
    const child = Bun.spawn(['true'])
    await child.exited

    return child.pid
  }

  describe('isProcessAlive', () => {
    it('finds the process that asks', () => {
      const isAlive = isProcessAlive(process.pid)

      expect(isAlive).toBe(true)
    })

    it('finds no process that has ended', async () => {
      const endedPid = await startEndedProcess()

      const isAlive = isProcessAlive(endedPid)

      expect(isAlive).toBe(false)
    })

    it('counts a process of another user as alive', () => {
      spyOn(process, 'kill').mockImplementationOnce(() => {
        throw foreignProcess
      })

      const isAlive = isProcessAlive(process.pid)

      expect(isAlive).toBe(true)
    })
  })

  describe('terminateProcess', () => {
    it('sends the stop signal to a process', () => {
      const kill = spyOn(process, 'kill').mockReturnValueOnce(true)

      terminateProcess(process.pid)

      expect(kill).toHaveBeenCalledWith(process.pid, 'SIGTERM')
    })

    it('reports a signal that went out', () => {
      spyOn(process, 'kill').mockReturnValueOnce(true)

      const isSent = terminateProcess(process.pid)

      expect(isSent).toBe(true)
    })

    it('treats a process that is already gone as stopped', () => {
      spyOn(process, 'kill').mockImplementationOnce(() => {
        throw missingProcess
      })

      const isSent = terminateProcess(process.pid)

      expect(isSent).toBe(true)
    })

    it('reports a process it may not signal', () => {
      spyOn(process, 'kill').mockImplementationOnce(() => {
        throw foreignProcess
      })

      const isSent = terminateProcess(process.pid)

      expect(isSent).toBe(false)
    })
  })
})
