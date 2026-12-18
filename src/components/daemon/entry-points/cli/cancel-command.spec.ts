import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { log } from '@clack/prompts'
import { CommandVerb } from '../../../../db'
import { freezeClock, restoreClock } from '../../../../shared/utils/testing/clock'
import { createTestTicket } from '../../../ticket/data-access/ticket.fixtures'
import { createTestCommand } from '../../data-access/command.fixtures'
import * as QueueCommandUseCase from '../../domain/queue-command-use-case'
import { cancelCommand } from './cancel-command'

const projectDir = '/project'
const ticketExternalId = 'TASK-1'

describe('cancel-command', () => {
  let now: number

  beforeEach(() => {
    now = freezeClock()
    spyOn(log, 'success').mockReturnValue()
  })

  afterEach(() => {
    restoreClock()
  })

  describe('cancelCommand', () => {
    it('queues a cancel of the ticket', async () => {
      const queueCommand = spyOn(QueueCommandUseCase, 'queueCommand')
      queueCommand.mockResolvedValueOnce({
        command: createTestCommand(),
        ticket: createTestTicket({ externalId: ticketExternalId }),
      })

      await cancelCommand({ projectDir, ticketExternalId })

      expect(queueCommand).toHaveBeenNthCalledWith(1, {
        now,
        projectDir,
        ticketExternalId,
        verb: CommandVerb.Cancel,
      })
    })

    it('says the daemon was asked to cancel the run', async () => {
      spyOn(QueueCommandUseCase, 'queueCommand').mockResolvedValueOnce({
        command: createTestCommand(),
        ticket: createTestTicket({ externalId: ticketExternalId }),
      })

      await cancelCommand({ projectDir, ticketExternalId })

      expect(log.success).toHaveBeenNthCalledWith(
        1,
        `Asked the daemon to cancel the run on ${ticketExternalId}.`
      )
    })
  })
})
