import type { ShowStatsInput } from '../../domain/show-stats-use-case.types'
import type { StatsCommandValues } from './stats-command-schema.types'

export interface StatsCommandInput extends Pick<ShowStatsInput, 'projectDir'>, StatsCommandValues {}
