import type { FilePath } from '../../../shared/utils'
import type { DoctorArea } from './doctor.types'

export interface RunDoctorInput {
  /**
   * Run only the checks of this area. Without one, every check runs.
   */
  area?: DoctorArea
  projectDir: FilePath
}
