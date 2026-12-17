import { describe, expect, it } from 'bun:test'
import { AppError } from '../../../shared/errors'
import { RunStartError } from './run.errors'
import { RunStartProblem } from './run.types'

describe('run.errors', () => {
  describe('RunStartError', () => {
    it.each([
      [
        { problem: RunStartProblem.LeaseLost, runId: 'r1' },
        'Run r1 lost its lease while the agent worked, so the agent was stopped.',
      ],
      [
        { problem: RunStartProblem.Interrupted, runId: 'r1' },
        'Run r1 was interrupted before its agent finished: the agent hit its timeout, or the harness ended the turn on its own.',
      ],
    ] as const)('says what is wrong with %j', (failure, message) => {
      const error = new RunStartError(failure)
      expect(error.message).toBe(message)
    })

    it('hands back a value outside the known set unchanged', () => {
      const foreignInput = { problem: 'foreign' } as never

      const foreignResult = RunStartError.describe(foreignInput)

      expect(foreignResult).toBe(foreignInput)
    })

    it('is an AppError', () => {
      const error = new RunStartError({ problem: RunStartProblem.LeaseLost, runId: 'r1' })
      expect(error).toBeInstanceOf(AppError)
    })

    it('keeps the failure for the caller', () => {
      const failure = { problem: RunStartProblem.LeaseLost, runId: 'r1' } as const

      const error = new RunStartError(failure)

      expect(error.runStartFailure).toBe(failure)
    })
  })
})
