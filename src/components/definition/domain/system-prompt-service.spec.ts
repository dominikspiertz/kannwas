import { describe, expect, it } from 'bun:test'
import { createSystemPrompt } from './system-prompt-service'

const shippedRules = '# Rules for every agent\n\nThe daemon writes the board.\n'

describe('system-prompt-service', () => {
  describe('createSystemPrompt', () => {
    it('sets the rules of the project off in a tag after the shipped rules', () => {
      const systemPrompt = createSystemPrompt({ projectRules: 'Run the tests.\n', shippedRules })

      expect(systemPrompt).toMatchInlineSnapshot(`
        "# Rules for every agent

        The daemon writes the board.

        <project-rules>
        Run the tests.
        </project-rules>"
      `)
    })

    it.each([
      ['no project file', ''],
      ['an empty project file', '\n'],
    ])('keeps only the shipped rules for %s', (_description, projectRules) => {
      const systemPrompt = createSystemPrompt({ projectRules, shippedRules })
      expect(systemPrompt).toBe(shippedRules.trim())
    })
  })
})
