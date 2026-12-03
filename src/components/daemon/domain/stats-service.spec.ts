import { describe, expect, it } from 'bun:test'
import type { Run } from '../../../db'
import { RunOutcome, RunStopReason } from '../../../db'
import { createTestRun } from '../../run/data-access/run.fixtures'
import { calculateStatsRows } from './stats-service'

const secondMs = 1000
const rankedRunCount = 20
const medianRank = 10
const slowRank = 19
const halfRate = 0.5
const quarterRate = 0.25

const createClosedRun = (durationMs: number, overrides: Partial<Run> = {}) => {
  const { startedAt } = createTestRun()

  return createTestRun({
    agent: 'coder',
    closedAt: startedAt + durationMs,
    outcome: RunOutcome.Advanced,
    stageId: 'doing',
    startedAt,
    stoppedAt: startedAt + durationMs,
    stopReason: RunStopReason.EndTurn,
    ...overrides,
  })
}

const createOpenRun = () => createTestRun({ agent: 'coder', stageId: 'doing' })

describe('stats-service', () => {
  describe('calculateStatsRows', () => {
    it('gives no row for no run', () => {
      const rows = calculateStatsRows([])
      expect(rows).toEqual([])
    })

    it('gives one row per stage and agent, ordered by stage then agent', () => {
      const runs = [
        createClosedRun(secondMs, { agent: 'tester', stageId: 'test' }),
        createClosedRun(secondMs, { agent: 'reviewer', stageId: 'doing' }),
        createClosedRun(secondMs, { agent: 'coder', stageId: 'doing' }),
        createClosedRun(secondMs, { agent: 'coder', stageId: 'doing' }),
      ]

      const rows = calculateStatsRows(runs)
      const stagesAndAgents = rows.map(({ agent, stageId }) => [stageId, agent])

      expect(stagesAndAgents).toEqual([
        ['doing', 'coder'],
        ['doing', 'reviewer'],
        ['test', 'tester'],
      ])
    })

    it('counts the runs of a row', () => {
      const runs = [createClosedRun(secondMs), createClosedRun(secondMs), createOpenRun()]

      const [row] = calculateStatsRows(runs)

      expect(row).toMatchObject({ runCount: 3 })
    })

    it('counts the runs that are not closed apart', () => {
      const runs = [createClosedRun(secondMs), createOpenRun()]

      const [row] = calculateStatsRows(runs)

      expect(row).toMatchObject({ openCount: 1 })
    })

    it('counts the runs by outcome', () => {
      const runs = [
        createClosedRun(secondMs),
        createClosedRun(secondMs, { outcome: RunOutcome.Reworked }),
        createClosedRun(secondMs, { outcome: RunOutcome.Failed }),
      ]

      const [row] = calculateStatsRows(runs)

      expect(row).toMatchObject({
        outcomeCounts: {
          [RunOutcome.Advanced]: 1,
          [RunOutcome.Failed]: 1,
          [RunOutcome.Reworked]: 1,
        },
      })
    })

    it('counts the runs by stop reason', () => {
      const runs = [
        createClosedRun(secondMs),
        createClosedRun(secondMs),
        createClosedRun(secondMs, { stopReason: RunStopReason.Error }),
      ]

      const [row] = calculateStatsRows(runs)

      expect(row).toMatchObject({
        stopReasonCounts: { [RunStopReason.EndTurn]: 2, [RunStopReason.Error]: 1 },
      })
    })

    it('takes the rework rate over the runs that have an outcome', () => {
      const runs = [
        createClosedRun(secondMs, { outcome: RunOutcome.Reworked }),
        createClosedRun(secondMs),
        createOpenRun(),
      ]

      const [row] = calculateStatsRows(runs)

      expect(row).toMatchObject({ reworkRate: halfRate })
    })

    it('takes the strand rate over all runs', () => {
      const runs = [
        createClosedRun(secondMs, { stopReason: RunStopReason.Stranded }),
        createClosedRun(secondMs),
        createClosedRun(secondMs),
        createClosedRun(secondMs),
      ]

      const [row] = calculateStatsRows(runs)

      expect(row).toMatchObject({ strandRate: quarterRate })
    })

    it('reads the median by nearest rank', () => {
      const durationsInSeconds = Array.from({ length: rankedRunCount }, (_, index) => index + 1)
      const runs = durationsInSeconds.map(seconds => createClosedRun(seconds * secondMs))

      const [row] = calculateStatsRows(runs)

      expect(row).toMatchObject({ durationP50Ms: medianRank * secondMs })
    })

    it('reads the slow percentile by nearest rank', () => {
      const durationsInSeconds = Array.from({ length: rankedRunCount }, (_, index) => index + 1)
      const runs = durationsInSeconds.map(seconds => createClosedRun(seconds * secondMs))

      const [row] = calculateStatsRows(runs)

      expect(row).toMatchObject({ durationP95Ms: slowRank * secondMs })
    })

    it('gives no duration while no run has stopped', () => {
      const [row] = calculateStatsRows([createOpenRun()])
      const durationP50Ms = row?.durationP50Ms

      expect(durationP50Ms).toBeUndefined()
    })

    it('gives no rework rate while no run has an outcome', () => {
      const [row] = calculateStatsRows([createOpenRun()])
      const reworkRate = row?.reworkRate

      expect(reworkRate).toBeUndefined()
    })
  })
})
