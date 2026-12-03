import { describe, expect, it } from 'bun:test'
import { CommandVerb } from '../../../db'
import { AppError } from '../../../shared/errors'
import { foreignValue } from '../../../shared/utils/testing/foreign-value'
import { CommandQueueError } from './queue.errors'
import { QueueProblem } from './queue.types'

describe('queue.errors', () => {
  describe('CommandQueueError', () => {
    it.each([
      [
        'a stage without an agent',
        { problem: QueueProblem.NoAgent, stageId: 'review' },
        'The stage "review" has no agent.',
      ],
      ['a ticket no run works on', { problem: QueueProblem.NoRun }, 'No run works on it.'],
      [
        'a ticket a run works on',
        { problem: QueueProblem.RunInProgress },
        'A run works on it already.',
      ],
      [
        'a project without a daemon',
        { problem: QueueProblem.NoDaemon, verb: CommandVerb.Cancel },
        'No daemon runs for this project, so no run works on a ticket. Nothing to cancel.',
      ],
      [
        'a ticket nobody knows',
        { problem: QueueProblem.UnknownTicket, ticketExternalId: 'TASK-9' },
        'Kannwas knows no ticket TASK-9. It knows a ticket once the daemon has seen it on the board.',
      ],
    ] as const)('says what is wrong for %s', (_description, unavailableQueue, expectedMessage) => {
      const error = new CommandQueueError(unavailableQueue)
      expect(error.message).toBe(expectedMessage)
    })

    it('hands back a value outside the known set unchanged', () => {
      const foreignInput = { problem: foreignValue } as never

      const foreignResult = CommandQueueError.describe(foreignInput)

      expect(foreignResult).toBe(foreignInput)
    })

    it('keeps the problem for the caller', () => {
      const unavailableQueue = { problem: QueueProblem.NoRun } as const

      const error = new CommandQueueError(unavailableQueue)

      expect(error.unavailableQueue).toBe(unavailableQueue)
    })

    it('is an AppError', () => {
      const error = new CommandQueueError({ problem: QueueProblem.NoRun })
      expect(error).toBeInstanceOf(AppError)
    })
  })
})
