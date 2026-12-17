import { describe, expect, it } from 'bun:test'
import { StageAgentState } from '../../definition'
import { createTestTicket } from '../../ticket/data-access/ticket.fixtures'
import { DispatchState } from './dispatch-service.types'
import { describeCondition } from './ticket-condition-service'
import type { DescribeConditionInput } from './ticket-condition-service.types'

const maxFailures = 3
const oneFailure = 1
const stageWithoutAgent = { state: StageAgentState.StageHasNoAgent } as const

describe('ticket-condition-service', () => {
  describe('describeCondition', () => {
    const createConditionInput = (
      dispatchState: DispatchState,
      overrides: Partial<Omit<DescribeConditionInput, 'dispatchState'>> = {}
    ): DescribeConditionInput => ({
      dispatchState,
      isDaemonRunning: true,
      stageAgent: { state: StageAgentState.Found },
      ticket: createTestTicket({
        externalId: 'TASK-1',
        failureCount: maxFailures,
        stageId: 'doing',
      }),
      ...overrides,
    })

    it('says a run works on a leased ticket while a daemon runs', () => {
      const condition = describeCondition(createConditionInput(DispatchState.Leased))
      expect(condition).toBe('A run works on it.')
    })

    it('says the next "kannwas up" closes the run on a leased ticket when no daemon runs', () => {
      const condition = describeCondition(
        createConditionInput(DispatchState.Leased, { isDaemonRunning: false })
      )

      expect(condition).toBe(
        'A run holds it, but no daemon runs: that run closes as stranded when "kannwas up" starts.'
      )
    })

    it('says how many failed runs stalled a ticket and how to clear it', () => {
      const condition = describeCondition(createConditionInput(DispatchState.Stalled))

      expect(condition).toBe(
        'Stalled: it failed 3 runs in a row. Nothing runs on it until a person clears it. "kannwas run TASK-1" starts the agent of its stage again.'
      )
    })

    it('says one failed run in the singular', () => {
      const condition = describeCondition(
        createConditionInput(DispatchState.Stalled, {
          ticket: createTestTicket({
            externalId: 'TASK-1',
            failureCount: oneFailure,
            stageId: 'doing',
          }),
        })
      )

      expect(condition).toStartWith('Stalled: it failed 1 run in a row.')
    })

    it('says a held ticket waits for a person', () => {
      const condition = describeCondition(createConditionInput(DispatchState.Held))

      expect(condition).toBe(
        'Held: nothing runs on it until a person clears it. "kannwas run TASK-1" starts the agent of its stage again.'
      )
    })

    it('says only the move on the board starts a held ticket in a stage without an agent', () => {
      const condition = describeCondition(
        createConditionInput(DispatchState.Held, { stageAgent: stageWithoutAgent })
      )

      expect(condition).toBe(
        'Held: it waits for a person. The stage "doing" has no agent, so nothing runs on it until it moves on the board to a stage with one.'
      )
    })

    it('says only the move on the board starts a stalled ticket in a stage without an agent', () => {
      const condition = describeCondition(
        createConditionInput(DispatchState.Stalled, { stageAgent: stageWithoutAgent })
      )

      expect(condition).toBe(
        'Stalled: it failed 3 runs in a row. The stage "doing" has no agent, so nothing runs on it until it moves on the board to a stage with one.'
      )
    })

    it.each([
      ['a daemon runs', true, 'Its failures stall it on the next tick.'],
      ['no daemon runs', false, 'Its failures stall it when "kannwas up" starts.'],
    ])('says when a stalling ticket stalls while %s', (_, isDaemonRunning, expectedCondition) => {
      const condition = describeCondition(
        createConditionInput(DispatchState.Stalling, { isDaemonRunning })
      )

      expect(condition).toBe(expectedCondition)
    })

    it.each([
      [
        'a daemon runs',
        true,
        'Ready for the agent of "doing". It starts within a tick, when a run is free.',
      ],
      [
        'no daemon runs',
        false,
        'Ready for the agent of "doing". No daemon runs: it starts when "kannwas up" does.',
      ],
    ])(
      'says when the agent starts on a ready ticket while %s',
      (_, isDaemonRunning, expectedCondition) => {
        const condition = describeCondition(
          createConditionInput(DispatchState.Ready, { isDaemonRunning })
        )

        expect(condition).toBe(expectedCondition)
      }
    )

    it.each([DispatchState.Ready, DispatchState.Stalling])(
      'says nothing runs on a %s ticket in a stage without an agent',
      dispatchState => {
        const condition = describeCondition(
          createConditionInput(dispatchState, { stageAgent: stageWithoutAgent })
        )

        expect(condition).toBe(
          'The stage "doing" has no agent, so nothing runs on it until it moves on the board to a stage with one.'
        )
      }
    )

    it('says nothing runs on a ready ticket whose agent this version cannot read', () => {
      const condition = describeCondition(
        createConditionInput(DispatchState.Ready, {
          stageAgent: { agentId: 'passer', state: StageAgentState.AgentFileMissing },
        })
      )

      expect(condition).toBe(
        'The current definition holds no agent file for "passer" that this version of Kannwas can read, so nothing runs on it until a new definition is adopted.'
      )
    })

    it('hands back a value outside the known set unchanged', () => {
      const foreignInput = 'foreign' as never

      const foreignResult = describeCondition(createConditionInput(foreignInput))

      expect(foreignResult).toBe(foreignInput)
    })
  })
})
