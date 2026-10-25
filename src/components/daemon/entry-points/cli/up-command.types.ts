import type { RunDaemonInput } from '../../domain/run-daemon-use-case.types'

/**
 * A stop asked for with Ctrl-C or SIGTERM is the normal end of the daemon. A refused project or
 * board is an AppError, which the CLI turns into its own failure code.
 */
export const UpExitCode = {
  Success: 0,
} as const

export type UpExitCode = (typeof UpExitCode)[keyof typeof UpExitCode]

export type RunUpCommandInput = Pick<RunDaemonInput, 'projectDir'>
