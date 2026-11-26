import type { Run } from '../../../db'
import type { VerdictJudgment } from '../../run'

/**
 * The comment a run leaves on its ticket: where it came from and went, the report the agent wrote
 * for the next reader, and the reason for the route. A run without a usable verdict has no report,
 * so the reason says why the ticket waits.
 */
export const createBoardComment = (
  { reason, stage, verdict }: Pick<VerdictJudgment, 'reason' | 'stage' | 'verdict'>,
  { stageId }: Pick<Run, 'stageId'>
) => {
  const verdictName = verdict?.verdict ?? 'no verdict'
  const destination = stage ? `moved to ${stage.label}` : 'stays'

  return [`Kannwas, stage ${stageId}: ${verdictName}, ${destination}.`, verdict?.report, reason]
    .filter(Boolean)
    .join('\n\n')
}
