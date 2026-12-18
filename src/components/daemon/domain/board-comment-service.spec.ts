import { describe, expect, it } from 'bun:test'
import { VerdictKind } from '../../run'
import { createBoardComment } from './board-comment-service'

describe('board-comment-service', () => {
  describe('createBoardComment', () => {
    it('gives the route and its reason, then what the agent reported', () => {
      const comment = createBoardComment({
        reason: 'The tests pass.',
        stage: { id: 'style', label: 'Style' },
        verdict: {
          reason: 'The tests pass.',
          report: 'Implemented the login.',
          routeTo: undefined,
          verdict: VerdictKind.Pass,
        },
      })

      expect(comment).toMatchInlineSnapshot(`
        "pass, moved to Style. The tests pass.

        Implemented the login."
      `)
    })

    it('gives only the route and its reason when the agent sent no verdict', () => {
      const comment = createBoardComment({
        reason: 'The agent ended without a verdict block.',
        stage: undefined,
        verdict: undefined,
      })

      expect(comment).toMatchInlineSnapshot(
        `"no verdict, stays. The agent ended without a verdict block."`
      )
    })
  })
})
