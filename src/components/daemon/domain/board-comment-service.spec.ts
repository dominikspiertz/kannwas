import { describe, expect, it } from 'bun:test'
import { VerdictKind } from '../../run'
import { createBoardComment } from './board-comment-service'

describe('board-comment-service', () => {
  describe('createBoardComment', () => {
    it('tells where the ticket came from and went, what the agent reported and why', () => {
      const comment = createBoardComment(
        {
          reason: 'The tests pass.',
          stage: { id: 'style', label: 'Style' },
          verdict: {
            reason: 'The tests pass.',
            report: 'Implemented the login.',
            routeTo: undefined,
            verdict: VerdictKind.Pass,
          },
        },
        { stageId: 'test' }
      )

      expect(comment).toMatchInlineSnapshot(`
        "Kannwas, stage test: pass, moved to Style.

        Implemented the login.

        The tests pass."
      `)
    })

    it('gives only the reason when the agent sent no verdict', () => {
      const comment = createBoardComment(
        {
          reason: 'The agent ended without a verdict block.',
          stage: undefined,
          verdict: undefined,
        },
        { stageId: 'test' }
      )

      expect(comment).toMatchInlineSnapshot(`
        "Kannwas, stage test: no verdict, stays.

        The agent ended without a verdict block."
      `)
    })
  })
})
