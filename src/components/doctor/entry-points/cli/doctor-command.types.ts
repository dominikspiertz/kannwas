import type { RunDoctorInput } from '../../domain/run-doctor-use-case.types'

export interface DoctorCommandInput extends Pick<RunDoctorInput, 'projectDir'> {
  optionalArgs: Record<string, unknown>
  options: Record<string, unknown>
}
