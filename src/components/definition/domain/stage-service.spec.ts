import { describe, expect, it } from 'bun:test'
import { createTestConfig } from './config.fixtures'
import { configSchema } from './config-schema'
import { createStages } from './stage-service'

describe('stage-service', () => {
  describe('createStages', () => {
    it.each([
      ['a plain status', 'Done', 'done'],
      ['several words', 'In Progress', 'in-progress'],
      ['a slash', 'Review/QA', 'review-qa'],
      ['an underscore', 'Code_Review', 'code-review'],
      ['an umlaut', 'Über Review', 'ueber-review'],
      ['a leading digit', '1st Review', '1st-review'],
    ])('slugs %s into an id', (_description, status, id) => {
      const [stage] = createStages([status])
      expect(stage).toMatchObject({ id, label: status })
    })

    it('builds stages the config schema accepts', () => {
      const statuses = createTestConfig().stages.map(({ label }) => label)

      const stages = createStages(statuses)
      const parsedStages = configSchema.shape.stages.safeParse(stages)

      expect(parsedStages.success).toBe(true)
    })
  })
})
