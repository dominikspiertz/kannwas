import { convertDurationToMs } from '../../../../shared/utils'
import { formatStats } from '../../domain/format-stats-service'
import { showStats } from '../../domain/show-stats-use-case'
import type { StatsCommandInput } from './stats-command.types'

export const statsCommand = async ({
  agent,
  all,
  definition,
  json,
  projectDir,
  since = convertDurationToMs('7d'),
  stage,
  ticket,
}: StatsCommandInput) => {
  const statsReport = await showStats({
    agent,
    definitionHash: definition,
    now: Date.now(),
    projectDir,
    sinceMs: all ? undefined : since,
    stageId: stage,
    ticketExternalId: ticket,
  })

  console.info(json ? JSON.stringify(statsReport, undefined, 2) : formatStats(statsReport))
}
