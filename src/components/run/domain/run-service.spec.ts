import { describe, expect, it } from 'bun:test'
import { RunStopReason } from '../../../db'
import { classifyRunStopReason } from './run-service'

describe('run-service', () => {
  describe('classifyRunStopReason', () => {
    it.each([
      ['a turn that ended', 'end_turn', RunStopReason.EndTurn],
      ['a turn that was cancelled', 'cancelled', RunStopReason.Cancelled],
      ['a turn the agent refused', 'refusal', RunStopReason.Refusal],
      ['a turn that ran out of tokens', 'max_tokens', RunStopReason.MaxTurns],
      ['a turn that ran out of requests', 'max_turn_requests', RunStopReason.MaxTurns],
    ] as const)('classifies %s', (_description, agentStopReason, runStopReason) => {
      const classified = classifyRunStopReason(agentStopReason)

      expect(classified).toBe(runStopReason)
    })
  })
})
