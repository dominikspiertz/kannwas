import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { EventKind, RunOutcome } from '../../../../db'
import { freezeClock, restoreClock } from '../../../../shared/utils/testing/clock'
import * as ShowStatsEventsUseCase from '../../domain/show-stats-events-use-case'
import * as ShowStatsRunsUseCase from '../../domain/show-stats-runs-use-case'
import * as ShowStatsUseCase from '../../domain/show-stats-use-case'
import { createTestStatsReport } from '../../domain/stats.fixtures'
import { StatsView } from '../../domain/stats.types'
import { statsCommand } from './stats-command'

const projectDir = '/project'
const sinceMs = 3_600_000
const weekMs = 604_800_000
const defaultLimit = 50
const listLimit = 10

describe('stats-command', () => {
  let now: number

  beforeEach(() => {
    now = freezeClock()
    spyOn(console, 'info').mockReturnValue()
  })

  afterEach(() => {
    restoreClock()
  })

  describe('statsCommand', () => {
    it('asks the flow for the runs the filters name', async () => {
      const showStats = spyOn(ShowStatsUseCase, 'showStats')
      showStats.mockResolvedValueOnce(createTestStatsReport())

      await statsCommand({
        agent: 'coder',
        all: false,
        definition: 'abc',
        json: false,
        projectDir,
        since: sinceMs,
        stage: 'doing',
        ticket: 'TASK-1',
      })

      expect(showStats).toHaveBeenNthCalledWith(1, {
        agent: 'coder',
        definitionHash: 'abc',
        now,
        projectDir,
        sinceMs,
        stageId: 'doing',
        ticketExternalId: 'TASK-1',
      })
    })

    it('asks for the last week when no window is given', async () => {
      const showStats = spyOn(ShowStatsUseCase, 'showStats')
      showStats.mockResolvedValueOnce(createTestStatsReport())

      await statsCommand({ all: false, json: false, projectDir })

      expect(showStats).toHaveBeenNthCalledWith(1, expect.objectContaining({ sinceMs: weekMs }))
    })

    it('asks for no window with --all', async () => {
      const showStats = spyOn(ShowStatsUseCase, 'showStats')
      showStats.mockResolvedValueOnce(createTestStatsReport())

      await statsCommand({ all: true, json: false, projectDir })

      expect(showStats).toHaveBeenNthCalledWith(1, expect.objectContaining({ sinceMs: undefined }))
    })

    it('prints the report as JSON', async () => {
      const statsReport = createTestStatsReport({ sinceMs: weekMs })
      spyOn(ShowStatsUseCase, 'showStats').mockResolvedValueOnce(statsReport)

      await statsCommand({ all: false, json: true, projectDir })

      expect(console.info).toHaveBeenNthCalledWith(1, JSON.stringify(statsReport, undefined, 2))
    })

    it('prints the report as a table without --json', async () => {
      spyOn(ShowStatsUseCase, 'showStats').mockResolvedValueOnce(createTestStatsReport())

      await statsCommand({ all: false, json: false, projectDir })

      expect(console.info).toHaveBeenNthCalledWith(1, expect.stringContaining('Rework rate'))
    })

    it('lists the runs for the view runs, at most the default limit of the newest', async () => {
      const showStatsRuns = spyOn(ShowStatsRunsUseCase, 'showStatsRuns')
      showStatsRuns.mockResolvedValueOnce({ isTruncated: false, limit: defaultLimit, rows: [] })

      await statsCommand({
        all: false,
        json: false,
        outcome: RunOutcome.Reworked,
        projectDir,
        view: StatsView.Runs,
      })

      expect(showStatsRuns).toHaveBeenNthCalledWith(1, {
        definitionHash: undefined,
        limit: defaultLimit,
        now,
        outcome: RunOutcome.Reworked,
        projectDir,
        sinceMs: weekMs,
      })
    })

    it('lists the events for the view events, with the run and the kind', async () => {
      const showStatsEvents = spyOn(ShowStatsEventsUseCase, 'showStatsEvents')
      showStatsEvents.mockResolvedValueOnce({ isTruncated: false, limit: listLimit, rows: [] })

      await statsCommand({
        all: false,
        json: false,
        kind: EventKind.ToolCall,
        limit: listLimit,
        projectDir,
        run: 'run-1',
        view: StatsView.Events,
      })

      expect(showStatsEvents).toHaveBeenNthCalledWith(1, {
        definitionHash: undefined,
        kind: EventKind.ToolCall,
        limit: listLimit,
        now,
        projectDir,
        runId: 'run-1',
        sinceMs: weekMs,
      })
    })

    it('prints the runs report as JSON for the view runs', async () => {
      const report = { isTruncated: false, limit: defaultLimit, rows: [], sinceMs: weekMs }
      spyOn(ShowStatsRunsUseCase, 'showStatsRuns').mockResolvedValueOnce(report)

      await statsCommand({ all: false, json: true, projectDir, view: StatsView.Runs })

      expect(console.info).toHaveBeenNthCalledWith(1, JSON.stringify(report, undefined, 2))
    })

    it('asks for no window on the view runs with --all', async () => {
      const showStatsRuns = spyOn(ShowStatsRunsUseCase, 'showStatsRuns')
      showStatsRuns.mockResolvedValueOnce({ isTruncated: false, limit: defaultLimit, rows: [] })

      await statsCommand({ all: true, json: false, projectDir, view: StatsView.Runs })

      expect(showStatsRuns).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ sinceMs: undefined })
      )
    })

    it('asks for no window on the view events with --all', async () => {
      const showStatsEvents = spyOn(ShowStatsEventsUseCase, 'showStatsEvents')
      showStatsEvents.mockResolvedValueOnce({ isTruncated: false, limit: defaultLimit, rows: [] })

      await statsCommand({ all: true, json: false, projectDir, view: StatsView.Events })

      expect(showStatsEvents).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ sinceMs: undefined })
      )
    })

    it('asks the events flow for the default limit when none is given', async () => {
      const showStatsEvents = spyOn(ShowStatsEventsUseCase, 'showStatsEvents')
      showStatsEvents.mockResolvedValueOnce({ isTruncated: false, limit: defaultLimit, rows: [] })

      await statsCommand({ all: false, json: false, projectDir, view: StatsView.Events })

      expect(showStatsEvents).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ limit: defaultLimit })
      )
    })

    it('prints the events report as JSON for the view events', async () => {
      const report = { isTruncated: false, limit: defaultLimit, rows: [], sinceMs: weekMs }
      spyOn(ShowStatsEventsUseCase, 'showStatsEvents').mockResolvedValueOnce(report)

      await statsCommand({ all: false, json: true, projectDir, view: StatsView.Events })

      expect(console.info).toHaveBeenNthCalledWith(1, JSON.stringify(report, undefined, 2))
    })

    it('prints the runs as a table for the view runs without --json', async () => {
      spyOn(ShowStatsRunsUseCase, 'showStatsRuns').mockResolvedValueOnce({
        isTruncated: false,
        limit: defaultLimit,
        rows: [],
      })

      await statsCommand({ all: false, json: false, projectDir, view: StatsView.Runs })

      expect(console.info).toHaveBeenNthCalledWith(1, expect.stringContaining('No runs match.'))
    })
  })
})
