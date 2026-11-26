import type { Ticket } from '../../../db'
import type { ResolvedConfig } from '../../definition'
import type { ParseVerdictResult } from './parse-verdict-service.types'
import type { Verdict } from './verdict-schema.types'

export interface JudgeVerdictInput extends Pick<Ticket, 'reworkCount'> {
  /**
   * How many reworks a ticket may have. The rework after that hands the ticket to a person.
   */
  maxReworks: number
  parseVerdictResult: ParseVerdictResult
  stageId: Ticket['stageId']
  /**
   * The pipeline in order. Forward is the next one, back is the one before.
   */
  stages: ResolvedConfig['stages']
}

/**
 * What the judgment of a verdict looks at once the block is read and its route is a stage.
 */
export interface JudgeFoundVerdictInput
  extends Pick<JudgeVerdictInput, 'maxReworks' | 'reworkCount' | 'stages'> {
  /**
   * The stage the agent named in `route_to`.
   */
  routedStage?: ResolvedConfig['stages'][number]
  /**
   * Where the stage of the run stands in the pipeline.
   */
  stageIndex: number
  verdict: Verdict
}

export interface InconclusiveJudgmentInput extends Pick<JudgeVerdictInput, 'reworkCount'> {
  reason: string
  /**
   * Absent when the agent sent no usable verdict.
   */
  verdict?: Verdict
}
