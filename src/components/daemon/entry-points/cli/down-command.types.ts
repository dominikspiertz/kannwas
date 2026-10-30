import type { StopDaemonInput } from '../../domain/stop-daemon-use-case.types'

/**
 * A daemon that is stopped, or was not running, is a success. A daemon that cannot be stopped is an
 * AppError, which the CLI turns into its own failure code.
 */
export const DownExitCode = {
  Success: 0,
} as const

export type DownExitCode = (typeof DownExitCode)[keyof typeof DownExitCode]

export type RunDownCommandInput = StopDaemonInput
