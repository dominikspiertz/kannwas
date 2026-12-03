import type { Run } from '../../../db'
import { appCommandName, appName, Separator } from '../../../shared/utils'
import type { VerdictJudgment } from '../../run'

export const defaultAuthor = appCommandName

/**
 * The comment of a run a person cancelled: the run left no verdict, so the ticket stays where it is
 * and waits for the person.
 */
export const createCancelComment = ({ stageId }: Pick<Run, 'stageId'>) =>
  `${appName}, stage ${stageId}: a person cancelled the run, so the ticket stays. A person decides what happens next.`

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

  return [`${appName}, stage ${stageId}: ${verdictName}, ${destination}.`, verdict?.report, reason]
    .filter(Boolean)
    .join(Separator.BlankLine)
}
