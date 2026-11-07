import { describe, expect, it } from 'bun:test'
import { AppError } from '../../../shared/errors'
import { StageAgentState } from '../../definition'
import { RunStartError } from './run.errors'
import { RunStartProblem } from './run.types'

describe('run.errors', () => {
  describe('RunStartError', () => {
    it.each([
      [
        {
          problem: RunStartProblem.StageAgentUnavailable,
          stageAgent: { agentId: 'dev', state: StageAgentState.AgentFileMissing },
          stageId: 'doing',
        },
        'The definition holds no readable agent file for "dev". Run kannwas init again, or restore the file.',
      ],
      [
        { problem: RunStartProblem.ConfigUnreadable },
        'The config of the current definition cannot be read.',
      ],
      [
        {
          problem: RunStartProblem.StageAgentUnavailable,
          stageAgent: { state: StageAgentState.ConfigUnreadable },
          stageId: 'doing',
        },
        'The config of the current definition cannot be read.',
      ],
      [
        { problem: RunStartProblem.LeaseLost, runId: 'r1' },
        'Run r1 lost its lease while the agent worked, so the agent was stopped.',
      ],
      [
        { problem: RunStartProblem.NoDefinition },
        'No definition was adopted yet. Run kannwas init.',
      ],
      [
        {
          problem: RunStartProblem.StageAgentUnavailable,
          stageAgent: { state: StageAgentState.StageHasNoAgent },
          stageId: 'review',
        },
        'Stage "review" has no agent, so nothing runs there.',
      ],
      [
        {
          problem: RunStartProblem.StageAgentUnavailable,
          stageAgent: { state: StageAgentState.StageUnknown },
          stageId: 'nowhere',
        },
        'The current definition has no stage "nowhere".',
      ],
      [{ problem: RunStartProblem.TicketUnknown, ticketId: 't1' }, 'There is no ticket t1.'],
    ] as const)('says what is wrong with %j', (failure, message) => {
      const error = new RunStartError(failure)

      expect(error.message).toBe(message)
    })

    it('is an AppError', () => {
      const error = new RunStartError({ problem: RunStartProblem.NoDefinition })

      expect(error).toBeInstanceOf(AppError)
    })

    it('keeps the failure for the caller', () => {
      const failure = { problem: RunStartProblem.NoDefinition } as const

      const error = new RunStartError(failure)

      expect(error.runStartFailure).toBe(failure)
    })
  })
})
