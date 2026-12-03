import { describe, expect, it } from 'bun:test'
import { createTestRun } from '../../run/data-access/run.fixtures'
import { calculateRunDurationMs } from './run-duration-service'

const startedAt = 1_000_000
const agentMs = 30_000
const applyMs = 5000

describe('run-duration-service', () => {
  describe('calculateRunDurationMs', () => {
    it('measures a stopped run from its start to its stop', () => {
      const run = createTestRun({ startedAt, stoppedAt: startedAt + agentMs })

      const durationMs = calculateRunDurationMs(run)

      expect(durationMs).toBe(agentMs)
    })

    it('leaves out the apply step after the stop', () => {
      const run = createTestRun({
        closedAt: startedAt + agentMs + applyMs,
        startedAt,
        stoppedAt: startedAt + agentMs,
      })

      const durationMs = calculateRunDurationMs(run)

      expect(durationMs).toBe(agentMs)
    })

    it('gives no duration while the run has not stopped', () => {
      const run = createTestRun({ startedAt, stoppedAt: null })

      const durationMs = calculateRunDurationMs(run)

      expect(durationMs).toBeUndefined()
    })
  })
})
