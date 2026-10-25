import type { CheckTransitionInput, CheckTransitionResult } from './transitions-service.types'
import { TransitionState } from './transitions-service.types'

export const checkTransition = ({
  from,
  stageIds,
  to,
}: CheckTransitionInput): CheckTransitionResult => {
  const fromIndex = stageIds.indexOf(from)
  const toIndex = stageIds.indexOf(to)

  if (fromIndex === -1 || toIndex === -1) {
    return { state: TransitionState.UnknownStage }
  }

  if (toIndex === fromIndex) {
    return { state: TransitionState.Unchanged }
  }

  if (toIndex < fromIndex) {
    return { state: TransitionState.Backward }
  }

  return { state: toIndex === fromIndex + 1 ? TransitionState.Forward : TransitionState.Skipped }
}
