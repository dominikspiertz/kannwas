import type { Run } from '../../../db'

/**
 * The agent time of a run, from its start to its stop, so every view that prints a duration means
 * the same. Absent while the run has not stopped: the apply step after the stop is not part of it.
 */
export const calculateRunDurationMs = ({
  startedAt,
  stoppedAt,
}: Pick<Run, 'startedAt' | 'stoppedAt'>) => (stoppedAt ? stoppedAt - startedAt : undefined)
