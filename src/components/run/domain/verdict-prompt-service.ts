import { Separator } from '../../../shared/utils'
import { VerdictKind } from './verdict.types'
import type { CreateVerdictPromptInput } from './verdict-prompt-service.types'

// A new verdict kind does not compile until it is described here, so the prompt never lags behind.
const verdictDescriptions = {
  [VerdictKind.Blocked]: 'something outside the repository has to happen first',
  [VerdictKind.Pass]: 'your stage is done',
  [VerdictKind.Question]: 'a person has to decide',
  [VerdictKind.Rework]: 'an earlier stage has to fix something',
} satisfies Record<VerdictKind, string>

// The block is text, not an object, so the verdict stays the first key: a weak model drops the last
// lines it sees. `route_to` is not in it, because a weak model filled in its own stage.
const verdictBlock = `\`\`\`json
{
  "verdict": "${VerdictKind.Pass}",
  "report": "<what you did and found, for the next reader>",
  "reason": "<why the ticket goes where it goes, in one sentence>"
}
\`\`\``

/**
 * The fixed message that asks the agent for its verdict once its work is done. It is sent in the
 * same session as the work, so it is the last thing the agent reads and it names the stages the
 * ticket may go to.
 */
export const createVerdictPrompt = ({ stageId, stages }: CreateVerdictPromptInput) => {
  const otherStageIds = stages
    .filter(({ id }) => id !== stageId)
    .map(({ id }) => `\`${id}\``)
    .join(Separator.Comma)

  return [
    `Your work on the stage \`${stageId}\` is over. Now reply with ONLY the block below, filled in. Write nothing before or after it and use no tool.`,
    verdictBlock,
    [
      '`verdict` is exactly one of:',
      ...Object.entries(verdictDescriptions).map(
        ([kind, description]) => `- \`${kind}\`: ${description}`
      ),
    ].join(Separator.Newline),
    `Only to send the ticket somewhere other than the default, add \`"route_to"\` with one of these stage ids: ${otherStageIds}. Otherwise leave it out.`,
  ].join(Separator.BlankLine)
}
