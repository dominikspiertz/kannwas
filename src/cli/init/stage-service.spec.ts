import { describe, expect, it } from 'bun:test'
import { configSchema } from '../../definition'
import { createStages } from './stage-service'

describe('stage-service', () => {
  describe('createStages', () => {
    const statuses = ['To Do', 'In Progress', 'Done']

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
      expect(stages.map(({ terminal }) => terminal)).toEqual([undefined, undefined, true])
    })

    it('builds stages the config schema accepts', () => {
      const stages = createStages(statuses)
      expect(configSchema.shape.stages.safeParse(stages).success).toBe(true)
    })
  })
})
