import { VerdictKind } from './verdict.types'
import type { CreateVerdictPromptInput } from './verdict-prompt-service.types'

// A new verdict kind does not compile until it is described here, so the prompt never lags behind.
const verdictDescriptions = {
  [VerdictKind.Blocked]: 'something outside the repository has to happen first',
  [VerdictKind.Pass]: 'your stage is done',
  [VerdictKind.Question]: 'a person has to decide',
  [VerdictKind.Rework]: 'an earlier stage has to fix something',
} satisfies Record<VerdictKind, string>

const verdictExample = {
  reason: 'Why the ticket goes where it goes, in a sentence.',
  report: 'What you did and found, for the next reader.',
  route_to: 'optional stage id',
  verdict: VerdictKind.Pass,
}

/**
 * The fixed message that asks the agent for its verdict once its work is done. It is sent in the
 * same session as the work, so it is the last thing the agent reads and it names the stages the
 * ticket may go to. It is Markdown, which is what the agent reads best.
 */
export const createVerdictPrompt = ({ stageId, stages }: CreateVerdictPromptInput) =>
  [
    '# Report your verdict',
    `Your work on the stage \`${stageId}\` has ended. Answer with one fenced \`json\` block and nothing else. Put the closing fence on a line of its own.`,
    `\`\`\`json\n${JSON.stringify(verdictExample, null, 2)}\n\`\`\``,
    '## Fields',
    [
      '- `verdict` (required) is one of:',
      ...Object.entries(verdictDescriptions).map(
        ([kind, description]) => `  - \`${kind}\`: ${description}`
      ),
      '- `report` (required): your handoff to the next reader.',
      '- `reason` (required): why the ticket goes where it goes, in a sentence.',
      `- \`route_to\` (optional): the stage the ticket goes to next, other than \`${stageId}\`. Leave it out to go one stage on after a pass and one back after a rework.`,
    ].join('\n'),
    '## Stages',
    stages.map(({ id, label }) => `- \`${id}\` (${label})`).join('\n'),
  ].join('\n\n')
