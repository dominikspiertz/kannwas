import type { z } from 'zod'
import type { HarnessId } from './harness.types'
import type { harnessSchema } from './harness-schema'

export type HarnessOptions = Extract<
  z.output<typeof harnessSchema>,
  { id: typeof HarnessId.ClaudeCode }
>['options']

/**
 * The options of a harness for its environment, which every harness takes.
 */
export type HarnessEnvOptions = Pick<NonNullable<HarnessOptions>, 'env' | 'forwardEnv'>
