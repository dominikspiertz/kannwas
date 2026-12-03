import type { ShowStatsInput } from '../../domain/show-stats-use-case.types'
import type { StatsCommandValues } from './stats-command-schema.types'

export interface StatsCommandInput extends Pick<ShowStatsInput, 'projectDir'>, StatsCommandValues {}

export interface PrintReportInput<R> {
  format: (report: R) => string
  json: StatsCommandValues['json']
  report: R
}
