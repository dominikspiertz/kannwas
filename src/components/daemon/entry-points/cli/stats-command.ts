import { convertDurationToMs } from '../../../../shared/utils'
import { formatStats, formatStatsEvents, formatStatsRuns } from '../../domain/format-service'
import { showStatsEvents } from '../../domain/show-stats-events-use-case'
import { showStatsRuns } from '../../domain/show-stats-runs-use-case'
import { showStats } from '../../domain/show-stats-use-case'
import { StatsView } from '../../domain/stats.types'
import type { PrintReportInput, StatsCommandInput } from './stats-command.types'

const printReport = <R>({ format, json, report }: PrintReportInput<R>) => {
  console.info(json ? JSON.stringify(report, undefined, 2) : format(report))
}

export const statsCommand = async ({
  agent,
  all,
  definition,
  json,
  kind,
  limit = 50,
  outcome,
  projectDir,
  run,
  since = convertDurationToMs('7d'),
  stage,
  ticket,
  view,
}: StatsCommandInput) => {
  const input = {
    agent,
    definitionHash: definition,
    now: Date.now(),
    projectDir,
    sinceMs: all ? undefined : since,
    stageId: stage,
    ticketExternalId: ticket,
  }

  switch (view) {
    case StatsView.Runs:
      printReport({
        format: formatStatsRuns,
        json,
        report: await showStatsRuns({ ...input, limit, outcome }),
      })
      break
    case StatsView.Events:
      printReport({
        format: formatStatsEvents,
        json,
        report: await showStatsEvents({ ...input, kind, limit, runId: run }),
      })
      break
    default:
      printReport({ format: formatStats, json, report: await showStats(input) })
  }
}
