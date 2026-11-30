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
        "Your work on the stage \`test\` is over. Now reply with ONLY the block below, filled in. Write nothing before or after it and use no tool.

        \`\`\`json
        {
          "verdict": "pass",
          "report": "<what you did and found, for the next reader>",
          "reason": "<why the ticket goes where it goes, in one sentence>"
        }
        \`\`\`

        \`verdict\` is exactly one of:
        - \`blocked\`: something outside the repository has to happen first
        - \`pass\`: your stage is done
        - \`question\`: a person has to decide
        - \`rework\`: an earlier stage has to fix something

        Only to send the ticket somewhere other than the default, add \`"route_to"\` with one of these stage ids: \`doing\`. Otherwise leave it out."
      `)
    })
  })
})
