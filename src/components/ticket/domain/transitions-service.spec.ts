import { describe, expect, it } from 'bun:test'
import { checkTransition } from './transitions-service'
import { TransitionState } from './transitions-service.types'

describe('transitions-service', () => {
  describe('checkTransition', () => {
    const stageIds = ['backlog', 'ready', 'analyze', 'plan', 'doing']

    it.each([
      ['one stage forward', 'ready', 'analyze', TransitionState.Forward],
      ['the first stage to the second', 'backlog', 'ready', TransitionState.Forward],
      ['a jump over one stage', 'ready', 'plan', TransitionState.Skipped],
      ['a jump over several stages', 'backlog', 'doing', TransitionState.Skipped],
      ['one stage backward', 'plan', 'analyze', TransitionState.Backward],
      ['several stages backward', 'doing', 'ready', TransitionState.Backward],
      ['the same stage', 'plan', 'plan', TransitionState.Unchanged],
      ['an unknown source', 'nowhere', 'plan', TransitionState.UnknownStage],
      ['an unknown target', 'plan', 'nowhere', TransitionState.UnknownStage],
    ])('judges %s', (_description, from, to, state) => {
      const result = checkTransition({ from, stageIds, to })
      expect(result).toEqual({ state })
    })
  })
})
