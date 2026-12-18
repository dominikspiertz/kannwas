import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { log } from '@clack/prompts'
import { CommandVerb } from '../../../../db'
import { freezeClock, restoreClock } from '../../../../shared/utils/testing/clock'
import { createTestTicket } from '../../../ticket/data-access/ticket.fixtures'
import { createTestCommand } from '../../data-access/command.fixtures'
import { createTestDaemon } from '../../data-access/daemon.fixtures'
import * as QueueCommandUseCase from '../../domain/queue-command-use-case'
import { runCommand } from './run-command'

const projectDir = '/project'
const ticketExternalId = 'TASK-1'

describe('run-command', () => {
  let now: number

  beforeEach(() => {
    now = freezeClock()
    spyOn(log, 'success').mockReturnValue()
  })

  afterEach(() => {
    restoreClock()
  })

  describe('runCommand', () => {
    it('queues a run of the ticket', async () => {
      const queueCommand = spyOn(QueueCommandUseCase, 'queueCommand')
      queueCommand.mockResolvedValueOnce({
        command: createTestCommand(),
        ticket: createTestTicket({ externalId: ticketExternalId }),
      })

      await runCommand({ projectDir, ticketExternalId })

      expect(queueCommand).toHaveBeenNthCalledWith(1, {
        now,
        projectDir,
        ticketExternalId,
        verb: CommandVerb.Run,
      })
    })

    it('names the daemon that takes the run', async () => {
      spyOn(QueueCommandUseCase, 'queueCommand').mockResolvedValueOnce({
        command: createTestCommand(),
        daemon: createTestDaemon({ pid: 4242 }),
        ticket: createTestTicket({ externalId: ticketExternalId }),
      })

      await runCommand({ projectDir, ticketExternalId })

      expect(log.success).toHaveBeenNthCalledWith(
        1,
        `Asked the daemon (pid 4242) to run ${ticketExternalId}. It starts within a tick, when a run is free.`
      )
    })

    it('says the run waits when no daemon runs', async () => {
      spyOn(QueueCommandUseCase, 'queueCommand').mockResolvedValueOnce({
        command: createTestCommand(),
        ticket: createTestTicket({ externalId: ticketExternalId }),
      })

      await runCommand({ projectDir, ticketExternalId })

      expect(log.success).toHaveBeenNthCalledWith(
        1,
        `Queued a run of ${ticketExternalId}. No daemon runs: it starts when "kannwas up" does.`
      )
    })
  })
})
