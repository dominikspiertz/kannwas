export const TransitionState = {
  Backward: 'backward',
  Forward: 'forward',
  Skipped: 'skipped',
  Unchanged: 'unchanged',
  UnknownStage: 'unknown-stage',
} as const

export type TransitionState = (typeof TransitionState)[keyof typeof TransitionState]

export interface CheckTransitionInput {
  from: string
  stageIds: string[]
  to: string
}

/**
 * `Forward` and `Backward` are legal moves. `Skipped` is a forward jump over a stage and is
 * refused. `UnknownStage` means `from` or `to` is not a stage of the pipeline.
 */
export interface CheckTransitionResult {
  state: TransitionState
}
