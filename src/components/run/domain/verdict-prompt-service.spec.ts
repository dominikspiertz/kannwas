import { describe, expect, it } from 'bun:test'
import { createVerdictPrompt } from './verdict-prompt-service'

describe('verdict-prompt-service', () => {
  describe('createVerdictPrompt', () => {
    it('asks for the verdict block and names the stages the ticket may go to', () => {
      const prompt = createVerdictPrompt({
        stageId: 'test',
        stages: [
          { id: 'doing', label: 'Doing' },
          { id: 'test', label: 'Test' },
        ],
      })

      expect(prompt).toMatchInlineSnapshot(`
        "# Report your verdict

        Your work on the stage \`test\` has ended. Answer with one fenced \`json\` block and nothing else. Put the closing fence on a line of its own.

        \`\`\`json
        {
          "reason": "Why the ticket goes where it goes, in a sentence.",
          "report": "What you did and found, for the next reader.",
          "route_to": "optional stage id",
          "verdict": "pass"
        }
        \`\`\`

        ## Fields

        - \`verdict\` (required) is one of:
          - \`blocked\`: something outside the repository has to happen first
          - \`pass\`: your stage is done
          - \`question\`: a person has to decide
          - \`rework\`: an earlier stage has to fix something
        - \`report\` (required): your handoff to the next reader.
        - \`reason\` (required): why the ticket goes where it goes, in a sentence.
        - \`route_to\` (optional): the stage the ticket goes to next, other than \`test\`. Leave it out to go one stage on after a pass and one back after a rework.

        ## Stages

        - \`doing\` (Doing)
        - \`test\` (Test)"
      `)
    })
  })
})
