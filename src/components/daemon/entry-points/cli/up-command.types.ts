import type { RunDaemonInput } from '../../domain/run-daemon-use-case.types'

export type RunUpCommandInput = Pick<RunDaemonInput, 'projectDir'>
