import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { freezeClock, restoreClock } from '../../../../shared/utils/testing/clock'
import * as ShowStatsUseCase from '../../domain/show-stats-use-case'
import { createTestStatsReport } from '../../domain/stats.fixtures'
import { statsCommand } from './stats-command'

const projectDir = '/project'
const sinceMs = 3_600_000
const weekMs = 604_800_000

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
  })
})
