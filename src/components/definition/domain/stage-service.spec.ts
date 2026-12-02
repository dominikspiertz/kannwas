import { describe, expect, it } from 'bun:test'
import { createTestConfig } from './config.fixtures'
import { configSchema } from './config-schema'
import { createStages } from './stage-service'

describe('stage-service', () => {
  describe('createStages', () => {
    const statuses = createTestConfig().stages.map(({ label }) => label)

    it.each([
      ['a plain status', 'Done', 'done'],
      ['several words', 'In Progress', 'in-progress'],
      ['a slash', 'Review/QA', 'review-qa'],
      ['an underscore', 'Code_Review', 'code-review'],
      ['an umlaut', 'Über Review', 'ueber-review'],
      ['a leading digit', '1st Review', '1st-review'],
    ])('slugs %s into an id', (_description, status, id) => {
      const [stage] = createStages([status, 'Done'])
      expect(stage).toMatchObject({ id, label: status })
    })

    it('marks only the last status as terminal', () => {
      const stages = createStages(statuses)
      const terminalFlags = stages.map(({ terminal }) => terminal)

      expect(terminalFlags).toEqual([undefined, undefined, true])
    })

    it('builds stages the config schema accepts', () => {
      const stages = createStages(statuses)
      const parsedStages = configSchema.shape.stages.safeParse(stages)

      expect(parsedStages.success).toBe(true)
    })
  })
})
