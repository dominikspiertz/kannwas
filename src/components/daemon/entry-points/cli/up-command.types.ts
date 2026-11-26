import type { RunDaemonInput } from '../../domain/run-daemon-use-case.types'

export type UpCommandInput = Pick<RunDaemonInput, 'projectDir'>
