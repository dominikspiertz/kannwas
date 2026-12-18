import { appCommandName, Separator } from '../../../shared/utils'
import type { VerdictJudgment } from '../../run'

export const defaultAuthor = appCommandName

export const cancelComment =
  'A person cancelled the run, so the ticket stays. A person decides what happens next.'

/**
 * The comment a run leaves on its ticket: the route and its reason, then the agent's report.
 */
export const createBoardComment = ({
  reason,
  stage,
  verdict,
}: Pick<VerdictJudgment, 'reason' | 'stage' | 'verdict'>) => {
  const verdictName = verdict?.verdict ?? 'no verdict'
  const destination = stage ? `moved to ${stage.label}` : 'stays'

  return [`${verdictName}, ${destination}. ${reason}`, verdict?.report]
    .filter(Boolean)
    .join(Separator.BlankLine)
}
