import type { RunDoctorInput } from '../../domain/run-doctor-use-case.types'
import type { DoctorCommandValues } from './doctor-command-schema.types'

export interface DoctorCommandInput
  extends Pick<RunDoctorInput, 'projectDir'>,
    DoctorCommandValues {}
