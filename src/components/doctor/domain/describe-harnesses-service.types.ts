import type { FindExecutablesResult, HarnessId } from '../../harness'

/**
 * A harness the config lists, and the result of finding its executables.
 */
export type HarnessLookup = FindExecutablesResult & { harnessId: HarnessId }
