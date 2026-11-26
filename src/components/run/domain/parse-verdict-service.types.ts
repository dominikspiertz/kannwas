import type { VerdictState } from './verdict.types'
import type { Verdict } from './verdict-schema.types'

export interface FoundVerdict {
  state: typeof VerdictState.Found
  verdict: Verdict
}

export interface InvalidVerdict {
  message: string
  state: typeof VerdictState.Invalid
}

export interface MissingVerdict {
  state: typeof VerdictState.Missing
}

export type ParseVerdictResult = FoundVerdict | InvalidVerdict | MissingVerdict
