import { describe, expect, it } from 'bun:test'
import { RunOutcome, RunStopReason } from '../../../db'
import { Separator } from '../../../shared/utils'
import { formatStats } from './format-stats-service'
import { createTestStatsRow } from './stats.fixtures'

const weekMs = 604_800_000
const slowRunMs = 300_000
const middleRunMs = 90_000
const runCount = 4
const reworkRate = 0.25

describe('format-stats-service', () => {
  describe('formatStats', () => {
    it('prints a table with a row per stage and agent', () => {
      const rows = [
        createTestStatsRow({
          agent: 'coder',
          durationP50Ms: middleRunMs,
          durationP95Ms: slowRunMs,
          outcomeCounts: { [RunOutcome.Advanced]: 3, [RunOutcome.Reworked]: 1 },
          reworkRate,
          runCount,
          stageId: 'doing',
          stopReasonCounts: { [RunStopReason.EndTurn]: runCount },
        }),
        createTestStatsRow({ agent: 'tester', runCount, stageId: 'test' }),
      ]

      const text = formatStats({ rows, sinceMs: weekMs })

      expect(text).toMatchInlineSnapshot(`
        "Runs of the last 7d
          Stage  Agent   Runs  Open  Advanced  Reworked  Halted  Failed  Stranded  p50     p95  Rework rate
          doing  coder   4     0     3         1         0       0       0         1m 30s  5m   25%
          test   tester  4     0     1         0         0       0       0         -       -    -"
      `)
    })

    it('says the runs reach back without a limit when no window is given', () => {
      const [windowLine] = formatStats({ rows: [createTestStatsRow()] }).split(Separator.Newline)
      expect(windowLine).toBe('All runs')
    })

    it('says so when no run matches', () => {
      const text = formatStats({ rows: [], sinceMs: weekMs })
      expect(text).toBe(`Runs of the last 7d${Separator.Newline}No runs match.`)
    })
  })
})
